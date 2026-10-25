import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { SessionUser } from "./types";
import { db } from "./db";
import { canAccess } from "./contract";
import { todayISO } from "./time";

const COOKIE_NAME = "omax_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 jours

/**
 * Clé qui signe les sessions. En production elle est obligatoire : sans elle,
 * n'importe qui connaissant la valeur de repli pourrait fabriquer une session
 * gérant. Une valeur de repli n'existe qu'en développement.
 */
export function sessionSecret(): string | null {
  const value = process.env.SESSION_SECRET;
  if (value) return value;
  return process.env.NODE_ENV === "production" ? null : "dev-only-session-secret";
}

function sign(payload: string): string {
  const key = sessionSecret();
  if (!key) throw new Error("SESSION_SECRET manquant : la connexion est désactivée.");
  return createHmac("sha256", key).update(payload).digest("base64url");
}

/**
 * Empreinte du mot de passe gérant, glissée dans la session : changer le mot
 * de passe déconnecte aussitôt toutes les sessions gérant ouvertes.
 */
function adminFingerprint(): string {
  return sign(`admin:${process.env.ADMIN_PASSWORD ?? ""}`).slice(0, 16);
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

// --- Codes PIN --------------------------------------------------------------

export function hashPin(pin: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(pin, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPin(pin: string, stored: string | null | undefined): boolean {
  if (!stored || !stored.includes(":")) return false;
  const [salt, hash] = stored.split(":");
  const candidate = scryptSync(pin, salt, 32).toString("hex");
  return safeEqual(candidate, hash);
}

export function verifyAdminPassword(password: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  return safeEqual(password, expected);
}

// --- Session ----------------------------------------------------------------

export async function createSession(user: SessionUser): Promise<void> {
  // l'échéance est signée avec la session : un cookie recopié ailleurs ne
  // survit pas à sa date de péremption
  const expires = Date.now() + MAX_AGE * 1000;
  const extra = user.role === "admin" ? { adm: adminFingerprint() } : {};
  const payload = Buffer.from(JSON.stringify({ ...user, ...extra, exp: expires })).toString(
    "base64url",
  );
  const store = await cookies();
  store.set(COOKIE_NAME, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

/**
 * Le salarié peut-il encore utiliser l'application ? Compte actif et contrat
 * non terminé. Si la base est momentanément injoignable, on ne déconnecte pas
 * tout le monde : la page affichera son propre message d'erreur.
 */
const employeeStillActive = cache(async (id: string): Promise<boolean> => {
  const { data, error } = await db()
    .from("employees")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) return true;
  if (!data) return false;
  return canAccess(data as Parameters<typeof canAccess>[0], todayISO());
});

/**
 * Session de la requête en cours (lue une seule fois par page grâce à `cache`).
 * Une session n'est valable que si sa signature, son échéance et le compte
 * qu'elle désigne sont toujours bons.
 */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  if (!sessionSecret()) return null;
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  if (!raw || !raw.includes(".")) return null;
  const [payload, signature] = raw.split(".");
  if (!safeEqual(sign(payload), signature)) return null;

  let parsed: SessionUser & { exp?: number; adm?: string };
  try {
    parsed = JSON.parse(Buffer.from(payload, "base64url").toString());
  } catch {
    return null;
  }
  if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) return null;

  if (parsed.role === "admin") {
    if (!parsed.adm || !safeEqual(parsed.adm, adminFingerprint())) return null;
    return { role: "admin", name: parsed.name };
  }
  if (parsed.role === "employee") {
    if (!(await employeeStillActive(parsed.id))) return null;
    return { role: "employee", id: parsed.id, name: parsed.name };
  }
  return null;
});

export async function requireSession(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) throw new Error("Session expirée : reconnectez-vous.");
  return session;
}

export async function requireAdmin(): Promise<SessionUser> {
  const session = await requireSession();
  if (session.role !== "admin") throw new Error("Action réservée à l'administrateur.");
  return session;
}

// --- Limitation des tentatives de connexion ---------------------------------

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

/**
 * Nombre de minutes de blocage restant, 0 si le compte est libre.
 * Sans la migration 005, la fonction ne bloque rien.
 */
export async function pinLockRemaining(employeeId: string): Promise<number> {
  const since = new Date(Date.now() - LOCK_MINUTES * 60 * 1000).toISOString();
  const { data, error } = await db()
    .from("login_attempts")
    .select("failed_at")
    .eq("employee_id", employeeId)
    .gte("failed_at", since)
    .order("failed_at", { ascending: false });
  if (error || !data || data.length < MAX_FAILED_ATTEMPTS) return 0;

  const oldest = Date.parse((data[data.length - 1] as { failed_at: string }).failed_at);
  const remaining = Math.ceil((oldest + LOCK_MINUTES * 60 * 1000 - Date.now()) / 60000);
  return Math.max(1, remaining);
}

// --- Connexion gérant ------------------------------------------------------

const ADMIN_MAX_PER_IP = 5;
const ADMIN_MAX_TOTAL = 20;

/** Adresse IP du visiteur, telle que transmise par l'hébergeur. */
export async function clientIp(): Promise<string> {
  const list = await headers();
  const forwarded = list.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || list.get("x-real-ip") || "inconnue";
}

/**
 * Minutes de blocage restantes pour la connexion gérant : 5 erreurs depuis une
 * même adresse, ou 20 au total (attaque répartie), sur 15 minutes.
 * Sans la migration 010, rien n'est bloqué.
 */
export async function adminLockRemaining(ip: string): Promise<number> {
  const since = new Date(Date.now() - LOCK_MINUTES * 60 * 1000).toISOString();
  const { data, error } = await db()
    .from("login_attempts")
    .select("ip, failed_at")
    .is("employee_id", null)
    .gte("failed_at", since)
    .order("failed_at", { ascending: false });
  if (error || !data) return 0;

  const rows = data as { ip: string | null; failed_at: string }[];
  const mine = rows.filter((row) => row.ip === ip);
  const blocking =
    mine.length >= ADMIN_MAX_PER_IP
      ? mine[ADMIN_MAX_PER_IP - 1]
      : rows.length >= ADMIN_MAX_TOTAL
        ? rows[ADMIN_MAX_TOTAL - 1]
        : null;
  if (!blocking) return 0;
  const remaining = Math.ceil(
    (Date.parse(blocking.failed_at) + LOCK_MINUTES * 60 * 1000 - Date.now()) / 60000,
  );
  return Math.max(1, remaining);
}

export async function recordAdminFailure(ip: string): Promise<void> {
  await db().from("login_attempts").insert({ employee_id: null, ip });
}

export async function clearAdminFailures(ip: string): Promise<void> {
  await db().from("login_attempts").delete().is("employee_id", null).eq("ip", ip);
}

export async function recordPinFailure(employeeId: string): Promise<void> {
  await db().from("login_attempts").insert({ employee_id: employeeId });
  // purge des tentatives anciennes, sans intérêt au-delà d'une journée
  await db()
    .from("login_attempts")
    .delete()
    .lt("failed_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
}

export async function clearPinFailures(employeeId: string): Promise<void> {
  await db().from("login_attempts").delete().eq("employee_id", employeeId);
}
