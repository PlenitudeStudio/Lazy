import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { envStatus, isConfigured } from "@/lib/db";
import { listEmployees } from "@/lib/queries";
import { loginAdmin, loginEmployee } from "@/actions/auth";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getSession()) redirect("/planning");

  if (!isConfigured()) {
    const status = envStatus();
    return (
      <main className="mx-auto max-w-lg p-6">
        <h1 className="mb-4 text-2xl font-bold">Configuration à terminer</h1>
        <div className="card space-y-4 text-sm leading-relaxed">
          <p>L&apos;application n&apos;est pas encore reliée à sa base de données.</p>

          <div>
            <p className="mb-2 font-semibold">État des variables d&apos;environnement :</p>
            <ul className="space-y-2">
              {status.map((item) => (
                <li key={item.name} className="flex gap-2">
                  <span aria-hidden>{item.ok ? "✅" : "❌"}</span>
                  <span>
                    <code className="rounded bg-slate-100 px-1">{item.name}</code>
                    <span className="ml-1 text-slate-500">
                      {item.ok ? "renseignée" : `manquante — ${item.hint}`}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-slate-500">
            Ajoutez les variables manquantes chez votre hébergeur, puis republiez
            l&apos;application <strong>sans réutiliser le cache de compilation</strong> : les
            variables ne sont prises en compte qu&apos;au moment de la publication.
          </p>
          <p className="text-slate-500">
            Le fichier README.md détaille chaque étape.
          </p>
        </div>
      </main>
    );
  }

  let employees: { id: string; first_name: string }[] = [];
  let dbError: string | null = null;
  try {
    employees = (await listEmployees(true)).map((e) => ({ id: e.id, first_name: e.first_name }));
  } catch (error) {
    dbError = (error as Error).message;
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-6">
      <header className="mb-6 text-center">
        <h1 className="text-3xl font-black tracking-tight text-brand-700">Lazy Suzy</h1>
        <p className="mt-1 text-sm text-slate-500">Plannings &amp; stocks du restaurant</p>
      </header>
      {dbError && (
        <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Base de données injoignable : {dbError}
        </p>
      )}
      <LoginForm employees={employees} loginAdmin={loginAdmin} loginEmployee={loginEmployee} />
    </main>
  );
}
