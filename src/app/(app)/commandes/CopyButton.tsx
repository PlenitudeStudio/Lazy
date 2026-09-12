"use client";

import { useState } from "react";

export function CopyButton({ text, label = "Copier la liste" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      className="btn-ghost btn-sm no-print"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          window.prompt("Copiez la liste ci-dessous :", text);
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? "Copié ✓" : label}
    </button>
  );
}

export function PrintButton() {
  return (
    <button type="button" className="btn-ghost no-print" onClick={() => window.print()}>
      Imprimer / PDF
    </button>
  );
}
