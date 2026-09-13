"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-6">
      <div className="card space-y-4">
        <h1 className="text-xl font-bold">Une erreur est survenue</h1>
        <p className="text-sm text-slate-600">
          L&apos;application n&apos;a pas réussi à afficher cette page. Le plus souvent, la base
          de données n&apos;a pas répondu : réessayer suffit.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={reset}>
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
