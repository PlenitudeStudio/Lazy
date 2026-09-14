import "server-only";
import { createHash } from "node:crypto";
import { db } from "./db";
import { ActionState, failure } from "./form";

export type Incident = {
  id: string;
  context: string;
  message: string;
  detail: string | null;
  fingerprint: string;
  occurrences: number;
  status: "new" | "resolved";
  notified_at: string | null;
  first_seen: string;
  last_seen: string;
};

/** Erreurs sans intérêt : elles relèvent de l'usage, pas d'un défaut technique. */
const EXPECTED = [
  "Session expirée",
  "Action réservée",
  "Produit introuvable",
  "Compte introuvable",
  "Code incorrect",
  "Mot de passe incorrect",
];

function isExpected(message: string): boolean {
  return EXPECTED.some((pattern) => message.includes(pattern));
}

function messageOf(error: unknown): string {
  return (error instanceof Error ? error.message : String(error ?? "")).trim() || "Erreur inconnue";
}

/**
 * Enregistre un incident technique et prévient l'administrateur par email.
 * N'échoue jamais : un problème de journalisation ne doit pas aggraver
 * l'incident qu'il est censé décrire.
 */
export async function logIncident(
  context: string,
  error: unknown,
  detail?: string,
): Promise<void> {
  const written = await writeIncident(context, error, detail);
  if (written) return;
  // la base était peut-être momentanément injoignable : on retente une fois
  await new Promise((resolve) => setTimeout(resolve, 1500));
  await writeIncident(context, error, detail);
}

async function writeIncident(
  context: string,
  error: unknown,
  detail?: string,
): Promise<boolean> {
  try {
    const message = messageOf(error);
    if (isExpected(message)) return true;

    const fingerprint = createHash("sha1").update(`${context}|${message}`).digest("hex").slice(0, 16);
    const now = new Date().toISOString();

    const existing = await db()
      .from("incidents")
      .select("*")
      .eq("fingerprint", fingerprint)
      .maybeSingle();
    if (existing.error) return false; // table absente ou base injoignable

    const previous = existing.data as Incident | null;
    if (previous) {
      await db()
        .from("incidents")
        .update({
          occurrences: previous.occurrences + 1,
          last_seen: now,
          status: "new",
          detail: detail ?? previous.detail,
        })
        .eq("id", previous.id);
      // on ne renotifie pas avant une heure
      const last = previous.notified_at ? Date.parse(previous.notified_at) : 0;
      if (Date.now() - last < 60 * 60 * 1000) return true;
      await notify(context, message, previous.occurrences + 1, detail);
      await db().from("incidents").update({ notified_at: now }).eq("id", previous.id);
      return true;
    }

    const created = await db()
      .from("incidents")
      .insert({ context, message, detail: detail ?? null, fingerprint, last_seen: now })
      .select("id")
      .maybeSingle();
    await notify(context, message, 1, detail);
    if (created.data) {
      await db().from("incidents").update({ notified_at: now }).eq("id", (created.data as { id: string }).id);
    }
    return !created.error;
  } catch {
    return false;
  }
}

/**
 * Envoie l'alerte par email si Resend est configuré (RESEND_API_KEY et
 * ALERT_EMAIL). Sans configuration, l'incident reste consultable dans
 * Admin → Incidents.
 */
async function notify(
  context: string,
  message: string,
  occurrences: number,
  detail?: string,
): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.ALERT_EMAIL;
  if (!key || !to) return;

  const body = {
    from: process.env.ALERT_FROM || "Lazy Suzy <onboarding@resend.dev>",
    to: [to],
    subject: `Lazy Suzy — incident technique (${context})`,
    text: [
      `Un incident technique est survenu dans l'application.`,
      ``,
      `Où : ${context}`,
      `Message : ${message}`,
      `Occurrences : ${occurrences}`,
      detail ? `Détail : ${detail}` : "",
      ``,
      `Consultez Admin → Incidents pour le marquer comme traité.`,
    ]
      .filter(Boolean)
      .join("\n"),
  };

  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // l'incident est déjà enregistré : l'échec de l'email n'ajoute rien
  }
}

/** Journalise l'erreur puis renvoie le message à afficher dans le formulaire. */
export async function reportFailure(error: unknown, context: string): Promise<ActionState> {
  await logIncident(context, error);
  return failure(error);
}

export async function listIncidents(): Promise<Incident[]> {
  const result = await db()
    .from("incidents")
    .select("*")
    .order("last_seen", { ascending: false })
    .limit(50);
  if (result.error) return [];
  return (result.data ?? []) as Incident[];
}
