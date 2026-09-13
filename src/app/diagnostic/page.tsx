import Link from "next/link";
import { db, envStatus, isConfigured, supabaseUrl } from "@/lib/db";

export const dynamic = "force-dynamic";

const TABLES = [
  "settings",
  "employees",
  "availabilities",
  "leave_requests",
  "day_templates",
  "role_needs",
  "schedules",
  "shifts",
  "suppliers",
  "products",
  "stock_movements",
];

type Check = { table: string; ok: boolean; detail: string };

async function checkTable(table: string): Promise<Check> {
  try {
    const { count, error } = await db()
      .from(table)
      .select("*", { count: "exact", head: true });
    if (error) return { table, ok: false, detail: error.message };
    return { table, ok: true, detail: `${count ?? 0} ligne(s)` };
  } catch (error) {
    return { table, ok: false, detail: (error as Error).message };
  }
}

/**
 * Page d'auto-diagnostic : elle attrape elle-même les erreurs pour pouvoir les
 * afficher, là où une page classique se contenterait de l'écran générique
 * « Application error ». Aucune donnée métier n'y est exposée.
 */
export default async function DiagnosticPage() {
  const env = envStatus();
  const configured = isConfigured();
  const url = supabaseUrl();
  const host = url ? url.replace(/^https?:\/\//, "").split(".")[0] : null;
  const checks = configured ? await Promise.all(TABLES.map(checkTable)) : [];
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
        {host && (
          <p className="mt-2 text-xs text-slate-500">Projet Supabase : {host}</p>
        )}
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
              ? "Certaines tables sont absentes : réexécutez le script supabase/schema.sql dans le SQL Editor de Supabase (il peut être relancé sans risque)."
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
