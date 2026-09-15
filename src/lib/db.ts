import "server-only";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

const REQUEST_TIMEOUT_MS = 8000;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Supabase se met en veille sur l'offre gratuite et la première requête peut
 * échouer ou traîner. On borne donc chaque appel dans le temps, et on retente
 * une fois les lectures — jamais les écritures, qui ne doivent pas être
 * exécutées deux fois.
 */
async function resilientFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const method = (init?.method ?? "GET").toUpperCase();
  const retryable = method === "GET" || method === "HEAD";
  let lastError: unknown;

  for (let attempt = 0; attempt <= (retryable ? 1 : 0); attempt++) {
    const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
    const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
    try {
      const response = await fetch(input, { ...init, signal });
      if (retryable && response.status >= 500 && attempt === 0) {
        await delay(300);
        continue;
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt === 0 && retryable) {
        await delay(300);
        continue;
      }
      throw error;
    }
  }

  throw lastError;
}

/**
 * Adresse du projet Supabase. `SUPABASE_URL` est lu à l'exécution : il suffit
 * donc de le renseigner puis de republier. `NEXT_PUBLIC_SUPABASE_URL` reste
 * accepté, mais sa valeur est figée au moment de la compilation.
 */
export function supabaseUrl(): string | undefined {
  return process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
}

export function supabaseKey(): string | undefined {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
}

/**
 * Client Supabase côté serveur (clé secrète).
 * Cette clé ne doit jamais être exposée au navigateur : tous les accès à la
 * base passent par des Server Actions ou des composants serveur.
 */
export function db(): SupabaseClient {
  if (client) return client;

  const url = supabaseUrl();
  const key = supabaseKey();
  if (!url || !key) {
    throw new Error(
      "Configuration manquante : renseignez SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans les variables d'environnement (voir README).",
    );
  }

  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: resilientFetch },
  });
  return client;
}

export function isConfigured(): boolean {
  return Boolean(supabaseUrl() && supabaseKey());
}

export type EnvStatus = { name: string; ok: boolean; hint: string };

/**
 * État des variables d'environnement, sans jamais divulguer leur contenu :
 * sert à diagnostiquer une mise en ligne incomplète.
 */
export function envStatus(): EnvStatus[] {
  const url = supabaseUrl();
  return [
    {
      name: "SUPABASE_URL",
      ok: Boolean(url),
      hint: "adresse du projet, de la forme https://xxxx.supabase.co",
    },
    {
      name: "SUPABASE_SERVICE_ROLE_KEY",
      ok: Boolean(supabaseKey()),
      hint: "clé secrète Supabase (sb_secret_… ou service_role)",
    },
    {
      name: "ADMIN_PASSWORD",
      ok: Boolean(process.env.ADMIN_PASSWORD),
      hint: "mot de passe de l'accès administrateur",
    },
    {
      name: "SESSION_SECRET",
      ok: Boolean(process.env.SESSION_SECRET),
      hint: "clé aléatoire qui signe les sessions",
    },
  ];
}

/** Lance une erreur lisible si Supabase renvoie une erreur. */
export function unwrap<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

export type StockChange = { applied: number; resulting: number };

/**
 * Applique une variation de stock sans risque de collision : la base verrouille
 * la ligne le temps du calcul (fonction `adjust_stock`, migration 005).
 * Tant que la migration n'est pas appliquée, on retombe sur une lecture puis
 * écriture, suffisante pour un usage à une personne à la fois.
 */
export async function adjustStock(
  productId: string,
  delta: number,
): Promise<StockChange | null> {
  const rpc = await db().rpc("adjust_stock", { p_product: productId, p_delta: delta });
  if (!rpc.error) {
    const row = (rpc.data as StockChange[] | null)?.[0];
    return row ?? null;
  }

  const current = await db().from("products").select("quantity").eq("id", productId).maybeSingle();
  if (current.error || !current.data) return null;
  const before = (current.data as { quantity: number }).quantity;
  const resulting = Math.round(Math.max(0, before + delta) * 1000) / 1000;
  const { error } = await db().from("products").update({ quantity: resulting }).eq("id", productId);
  if (error) return null;
  return { applied: Math.round((resulting - before) * 1000) / 1000, resulting };
}
