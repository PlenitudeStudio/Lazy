"use client";

import { useState } from "react";

/**
 * Message prêt à envoyer à l'équipe une fois le planning publié : l'application
 * ne notifie personne d'elle-même, c'est l'administrateur qui déclenche l'envoi.
 */
export function NotifyTeam({ message }: { message: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="no-print card border-l-4 border-emerald-400">
      <h2 className="font-semibold">Prévenir l&apos;équipe</h2>
      <p className="mt-1 whitespace-pre-line rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
        {message}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a
          className="btn-primary"
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Envoyer sur WhatsApp
        </a>
        <button
          type="button"
          className="btn-ghost"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(message);
            } catch {
              window.prompt("Copiez le message :", message);
            }
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? "Copié ✓" : "Copier le message"}
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        WhatsApp s&apos;ouvre et vous choisissez le groupe. Les salariés se connectent avec
        leur prénom et leur code à 4 chiffres.
      </p>
    </div>
  );
}
