import "server-only";
import { cookies } from "next/headers";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { SessionUser } from "./types";
import { db } from "./db";

const COOKIE_NAME = "omax_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 jours

function secret(): string {
  return process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || "omax-dev-secret";
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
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
  const payload = Buffer.from(JSON.stringify({ ...user, exp: expires })).toString("base64url");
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

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  if (!raw || !raw.includes(".")) return null;
  const [payload, signature] = raw.split(".");
  if (!safeEqual(sign(payload), signature)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString()) as SessionUser & {
      exp?: number;
    };
    if (typeof parsed.exp === "number" && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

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
