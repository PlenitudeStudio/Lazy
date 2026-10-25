import Link from "next/link";
import { db, envStatus, isConfigured } from "@/lib/db";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** `since` renvoie à la migration qui crée la table, pour savoir quoi exécuter. */
const TABLES: { name: string; since?: string }[] = [
  { name: "settings" },
  { name: "employees" },
  { name: "availabilities" },
  { name: "leave_requests" },
  { name: "day_templates" },
  { name: "role_needs" },
  { name: "schedules" },
  { name: "shifts" },
  { name: "suppliers" },
  { name: "products" },
  { name: "stock_movements" },
  { name: "incidents", since: "002_incidents.sql" },
  { name: "recipes", since: "003_production.sql" },
  { name: "recipe_items", since: "003_production.sql" },
  { name: "production_plans", since: "003_production.sql" },
  { name: "production_items", since: "003_production.sql" },
  { name: "product_categories", since: "004_categories.sql" },
];

type Check = { table: string; ok: boolean; detail: string; since?: string };

async function checkTable(
  entry: { name: string; since?: string },
  detailed: boolean,
): Promise<Check> {
  const base = { table: entry.name, since: entry.since };
  try {
    const { count, error } = await db()
      .from(entry.name)
      .select("*", { count: "exact", head: true });
    if (error) return { ...base, ok: false, detail: error.message };
    return { ...base, ok: true, detail: detailed ? `${count ?? 0} ligne(s)` : "accessible" };
  } catch (error) {
    return { ...base, ok: false, detail: (error as Error).message };
  }
}

/**
 * Page d'auto-diagnostic : elle attrape elle-même les erreurs pour pouvoir les
 * afficher, là où une page classique se contenterait de l'écran générique
 * « Application error ». Aucune donnée métier n'y est exposée.
 */
export default async function DiagnosticPage() {
  // réservé au gérant : la page décrit la configuration et la base. Tant que
  // l'application n'est pas configurée, la page de connexion affiche déjà
  // l'état des variables.
  if ((await getSession())?.role !== "admin") {
    return (
      <main className="mx-auto max-w-lg space-y-4 p-6">
        <h1 className="text-2xl font-bold">Diagnostic</h1>
        <p className="card text-sm text-slate-600">
          Cette page est réservée au gérant.{" "}
          <Link href="/connexion" className="font-bold text-brand-600">
            Se connecter
          </Link>
        </p>
      </main>
    );
  }

  const env = envStatus();
  const configured = isConfigured();
  const detailed = true;
  const checks = configured
    ? await Promise.all(TABLES.map((entry) => checkTable(entry, detailed)))
    : [];
  const failed = checks.filter((c) => !c.ok);

  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <div>
        <h1 className="text-2xl font-bold">Diagnostic</h1>
        <p className="text-sm text-slate-500">
          État de la configuration et de la base de données.
        </p>
      </div>

      <section className="card">
        <h2 className="mb-2 font-semibold">Variables d&apos;environnement</h2>
        <ul className="space-y-1 text-sm">
          {env.map((item) => (
            <li key={item.name}>
              <span aria-hidden>{item.ok ? "✅" : "❌"}</span>{" "}
              <code className="rounded bg-slate-100 px-1">{item.name}</code>
              <span className="ml-1 text-slate-500">
                {item.ok ? "renseignée" : "manquante"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2 className="mb-2 font-semibold">Tables de la base</h2>
        {!configured && (
          <p className="text-sm text-slate-500">
            Impossible de tester : la connexion à la base n&apos;est pas configurée.
          </p>
        )}
        <ul className="space-y-1 text-sm">
          {checks.map((check) => (
            <li key={check.table}>
              <span aria-hidden>{check.ok ? "✅" : "❌"}</span>{" "}
              <code className="rounded bg-slate-100 px-1">{check.table}</code>
              <span className="ml-1 text-slate-500">{check.detail}</span>
            </li>
          ))}
        </ul>
        {failed.length > 0 && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {failed.some((c) => /does not exist|schema cache/i.test(c.detail))
              ? `Tables absentes : exécutez ${
                  Array.from(new Set(failed.map((c) => c.since).filter(Boolean))).join(", ") ||
                  "supabase/schema.sql"
                } dans le SQL Editor de Supabase (relançable sans risque).`
              : "La base répond avec une erreur : vérifiez que la clé secrète appartient bien à ce projet Supabase."}
          </p>
        )}
      </section>

      <Link href="/connexion" className="btn-ghost">
        Retour à la connexion
      </Link>
    </main>
  );
}
