"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="fr">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "2rem", lineHeight: 1.6 }}>
        <h1 style={{ fontSize: "1.25rem", fontWeight: 700 }}>Une erreur est survenue</h1>
        <p>L&apos;application n&apos;a pas pu démarrer correctement.</p>
        <p>
          <button
            type="button"
            onClick={reset}
            style={{
              padding: "0.6rem 1rem",
              borderRadius: "0.75rem",
              border: 0,
              background: "#1d4ed8",
              color: "#fff",
              fontWeight: 600,
            }}
          >
            Réessayer
          </button>
        </p>
        <p style={{ color: "#64748b", fontSize: "0.85rem" }}>
          Page de diagnostic : <a href="/diagnostic">/diagnostic</a>
          {error.digest ? ` — référence ${error.digest}` : ""}
        </p>
      </body>
    </html>
  );
}
