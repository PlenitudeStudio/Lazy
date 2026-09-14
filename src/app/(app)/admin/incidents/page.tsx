import { listIncidents } from "@/lib/incidents";
import { deleteIncident, resolveIncident } from "@/actions/incidents";
import { ActionForm, SubmitButton } from "@/components/ActionForm";

export const dynamic = "force-dynamic";

function formatDate(value: string): string {
  return new Date(value).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function IncidentsPage() {
  const incidents = await listIncidents();
  const open = incidents.filter((i) => i.status === "new");
  const resolved = incidents.filter((i) => i.status === "resolved");
  const alertsOn = Boolean(process.env.RESEND_API_KEY && process.env.ALERT_EMAIL);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Incidents techniques</h1>
        <p className="text-sm text-slate-500">
          Chaque erreur rencontrée par l&apos;application est enregistrée ici, regroupée par
          type et comptée.
        </p>
      </div>

      <div
        className={`card text-sm ${alertsOn ? "border-l-4 border-emerald-400" : "border-l-4 border-amber-400"}`}
      >
        {alertsOn ? (
          <p>
            <strong>Alertes email actives.</strong> Vous recevez un message dès qu&apos;un
            nouveau type d&apos;incident survient (au plus une alerte par heure et par type).
          </p>
        ) : (
          <p>
            <strong>Alertes email inactives.</strong> Pour les activer, ajoutez les variables{" "}
            <code className="rounded bg-slate-100 px-1">RESEND_API_KEY</code> et{" "}
            <code className="rounded bg-slate-100 px-1">ALERT_EMAIL</code> chez votre
            hébergeur. Les incidents restent consultables sur cette page.
          </p>
        )}
      </div>

      {[
        { title: "À traiter", items: open, empty: "Aucun incident en attente. " },
        { title: "Traités", items: resolved, empty: "Aucun incident traité." },
      ].map((group) => (
        <section key={group.title} className="card">
          <h2 className="mb-2 font-semibold">
            {group.title} ({group.items.length})
          </h2>
          <ul className="divide-y divide-slate-100">
            {group.items.map((incident) => (
              <li key={incident.id} className="space-y-2 py-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="chip bg-slate-100 text-slate-600">{incident.context}</span>
                    {incident.occurrences > 1 && (
                      <span className="chip bg-amber-100 text-amber-800">
                        {incident.occurrences} fois
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-medium">{incident.message}</p>
                  {incident.detail && (
                    <p className="text-xs text-slate-500">{incident.detail}</p>
                  )}
                  <p className="text-xs text-slate-400">
                    Première fois le {formatDate(incident.first_seen)} · dernière fois le{" "}
                    {formatDate(incident.last_seen)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <ActionForm action={resolveIncident} quiet>
                    <input type="hidden" name="id" value={incident.id} />
                    <input
                      type="hidden"
                      name="status"
                      value={incident.status === "new" ? "resolved" : "new"}
                    />
                    <SubmitButton className="btn-ghost btn-sm">
                      {incident.status === "new" ? "Marquer traité" : "Rouvrir"}
                    </SubmitButton>
                  </ActionForm>
                  <ActionForm action={deleteIncident} quiet>
                    <input type="hidden" name="id" value={incident.id} />
                    <SubmitButton className="btn-danger btn-sm" confirm="Supprimer cet incident ?">
                      Supprimer
                    </SubmitButton>
                  </ActionForm>
                </div>
              </li>
            ))}
            {group.items.length === 0 && (
              <li className="py-2 text-sm text-slate-500">{group.empty}</li>
            )}
          </ul>
        </section>
      ))}

      <p className="text-xs text-slate-400">
        Si cette page reste vide alors que des erreurs surviennent, exécutez la migration{" "}
        <code className="rounded bg-slate-100 px-1">supabase/migrations/002_incidents.sql</code>{" "}
        dans Supabase.
      </p>
    </div>
  );
}
