"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { reportClientIncident } from "@/actions/incidents";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();

  useEffect(() => {
    console.error(error);
    // remonte l'incident à l'administrateur, sans bloquer l'affichage
    reportClientIncident(pathname, error.digest, error.message).catch(() => {});
  }, [error, pathname]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-6">
      <div className="card space-y-4">
        <h1 className="text-xl font-bold">Une erreur est survenue</h1>
        <p className="text-sm text-slate-600">
          L&apos;application n&apos;a pas réussi à afficher cette page. Cela arrive quand la page
          est restée ouverte longtemps, ou quand la base de données a mis trop de temps à
          répondre : recharger la page suffit presque toujours.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-primary"
            onClick={() => window.location.reload()}
          >
            Recharger la page
          </button>
          <button type="button" className="btn-ghost" onClick={reset}>
            Réessayer
          </button>
          <Link href="/planning" className="btn-ghost">
            Retour au planning
          </Link>
          <Link href="/diagnostic" className="btn-ghost">
            Diagnostic
          </Link>
        </div>
        <p className="text-xs text-slate-400">
          Si le problème persiste, ouvrez la page <strong>Diagnostic</strong> : elle indique
          précisément ce qui ne répond pas.
          {error.digest && <> (référence technique : {error.digest})</>}
        </p>
      </div>
    </main>
  );
}
