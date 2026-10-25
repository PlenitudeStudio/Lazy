import { redirect } from "next/navigation";
import { getSession, sessionSecret } from "@/lib/auth";
import { canAccess } from "@/lib/contract";
import { todayISO } from "@/lib/time";
import { envStatus, isConfigured } from "@/lib/db";
import { listEmployees } from "@/lib/queries";
import { loginAdmin, loginEmployee } from "@/actions/auth";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getSession()) redirect("/planning");

  if (!isConfigured() || !sessionSecret()) {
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
    // contrat terminé : le prénom disparaît de la liste
    const today = todayISO();
    employees = (await listEmployees(true))
      .filter((e) => canAccess(e, today))
      .map((e) => ({ id: e.id, first_name: e.first_name }));
  } catch (error) {
    dbError = (error as Error).message;
  }

  return (
    <main className="relative mx-auto min-h-screen max-w-md overflow-hidden bg-slate-100">
      <ArtDecoFrame />
      <div className="relative flex min-h-screen flex-col items-center gap-6 px-10 pb-16 pt-20">
        <header className="text-center">
          <h1 className="wordmark text-[54px] leading-none">Lazy Suzy</h1>
          <p className="tagline mt-1 text-lg">Smoky streetfood à la Française</p>
        </header>
        {dbError && (
          <p className="w-full rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-800">
            Base de données injoignable : {dbError}
          </p>
        )}
        <div className="w-full">
          <LoginForm employees={employees} loginAdmin={loginAdmin} loginEmployee={loginEmployee} />
        </div>
      </div>
    </main>
  );
}

/** Double filet aux coins arrondis et arches, repris de la charte du restaurant. */
function ArtDecoFrame() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute inset-3.5 rounded-[34px] border-[1.5px] border-brand-600" />
      <div className="absolute inset-[21px] rounded-[28px] border border-brand-600" />
      <div className="absolute -top-10 left-1/2 h-20 w-[100px] -translate-x-1/2 rounded-b-[50px] border-[1.5px] border-brand-600 bg-slate-100" />
      <div className="absolute left-1/2 top-0 h-[26px] w-9 -translate-x-1/2 rounded-b-[18px] bg-brand-600" />
      <div className="absolute -bottom-10 left-1/2 h-20 w-[100px] -translate-x-1/2 rounded-t-[50px] border-[1.5px] border-brand-600 bg-slate-100" />
      <div className="absolute bottom-0 left-1/2 h-[26px] w-9 -translate-x-1/2 rounded-t-[18px] bg-brand-600" />
    </div>
  );
}
