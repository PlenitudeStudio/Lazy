/**
 * Affiché dès qu'on touche un onglet, pendant que le serveur prépare la page :
 * la navigation réagit immédiatement au lieu de sembler figée.
 */
export default function Loading() {
  return (
    <div className="animate-pulse space-y-4" role="status" aria-label="Chargement">
      <div className="space-y-2">
        <div className="h-9 w-48 rounded-full bg-slate-200" />
        <div className="h-4 w-64 rounded-full bg-slate-200/70" />
      </div>
      <div className="h-12 rounded-2xl bg-slate-200/70" />
      {[0, 1, 2].map((index) => (
        <div key={index} className="space-y-2.5 rounded-3xl bg-slate-50 p-4 ring-1 ring-slate-200">
          <div className="h-5 w-40 rounded-full bg-slate-200" />
          <div className="h-4 w-full rounded-full bg-slate-200/70" />
          <div className="h-4 w-2/3 rounded-full bg-slate-200/70" />
        </div>
      ))}
      <span className="sr-only">Chargement…</span>
    </div>
  );
}
