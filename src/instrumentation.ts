/**
 * Point d'entrée d'observation de Next.js. `onRequestError` reçoit l'erreur
 * réelle côté serveur, avant qu'elle ne soit anonymisée pour le navigateur :
 * c'est le seul endroit où le vrai message peut être journalisé.
 */
export async function onRequestError(
  error: unknown,
  request: { path: string; method: string },
  context: { routerKind: string; routeType: string },
): Promise<void> {
  // le journal d'incidents utilise des modules Node : sous cette forme, le
  // compilateur l'écarte entièrement de la version Edge
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { logIncident } = await import("./lib/incidents");
    const digest = (error as { digest?: string })?.digest;
    await logIncident(
      `page ${request.path}`,
      error,
      [
        `${request.method} · ${context.routerKind} · ${context.routeType}`,
        digest ? `référence ${digest}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
    );
  }
}

export function register(): void {
  // rien à initialiser : seul onRequestError est utilisé
}
