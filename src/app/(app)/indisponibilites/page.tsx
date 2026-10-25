import { getSession } from "@/lib/auth";
import { canAccess } from "@/lib/contract";
import {
  listAvailabilities,
  listAvailabilitiesFor,
  listEmployees,
  listLeaves,
  listLeavesFor,
} from "@/lib/queries";
import { addAvailability, cancelLeave, deleteAvailability, requestLeave } from "@/actions/employee";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { addDays, formatDayFr, formatDayShortFr, todayISO, weekStartOf } from "@/lib/time";
import { Availability, LeaveRequest } from "@/lib/types";

export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-700",
};
const STATUS_LABEL: Record<string, string> = {
  pending: "En attente",
  approved: "Validé",
  rejected: "Refusé",
};

export default async function AvailabilityPage({
  searchParams,
}: {
  searchParams: Promise<{ salarie?: string }>;
}) {
  const session = await getSession();
  const params = await searchParams;
  const isAdmin = session?.role === "admin";
  const firstWeek = weekStartOf(todayISO());
  const horizon = addDays(firstWeek, 27);
  const knownId = session?.role === "employee" ? session.id : params.salarie || "";

  // tout part en même temps : un seul aller-retour vers la base
  const [employees, ownAvailabilities, ownLeaves, teamAvailabilities, teamLeaves] =
    await Promise.all([
      listEmployees(true),
      knownId ? listAvailabilitiesFor(knownId) : null,
      knownId ? listLeavesFor(knownId) : null,
      isAdmin ? listAvailabilities(firstWeek, horizon) : null,
      isAdmin ? listLeaves() : null,
    ]);

  const employeeId = knownId || employees[0]?.id || "";

  if (!employeeId) {
    return (
      <div className="card">
        <p className="text-sm text-slate-500">
          Aucun salarié enregistré. Ajoutez votre équipe dans Admin → Personnel.
        </p>
      </div>
    );
  }

  // seul cas en deux temps : le gérant arrive sans salarié choisi
  const [availabilities, leaves] =
    ownAvailabilities && ownLeaves
      ? [ownAvailabilities, ownLeaves]
      : await Promise.all([listAvailabilitiesFor(employeeId), listLeavesFor(employeeId)]);

  // Récapitulatif des 4 prochaines semaines : l'admin voit toute l'équipe,
  // un salarié ne voit que ses propres demandes.
  const recapAvailabilities =
    teamAvailabilities ?? availabilities.filter((a) => a.day >= firstWeek && a.day <= horizon);
  const recapLeaves = (teamLeaves ?? leaves).filter(
    (l) => l.end_day >= firstWeek && l.start_day <= horizon,
  );
  const names = new Map(employees.map((e) => [e.id, e.first_name]));

  const weeks = [0, 1, 2, 3].map((index) => {
    const start = addDays(firstWeek, index * 7);
    const end = addDays(start, 6);
    const items = [
      ...recapAvailabilities
        .filter((a) => a.day >= start && a.day <= end)
        .map((a) => ({
          key: `a-${a.id}`,
          who: names.get(a.employee_id) ?? "",
          when: formatDayFr(a.day),
          what: a.service ? `Indisponible le ${a.service}` : "Indisponible",
          status: "auto" as const,
          note: a.reason,
        })),
      ...recapLeaves
        .filter((l) => l.end_day >= start && l.start_day <= end)
        .map((l) => ({
          key: `l-${l.id}`,
          who: names.get(l.employee_id) ?? "",
          when:
            l.start_day === l.end_day
              ? formatDayFr(l.start_day)
              : `${formatDayFr(l.start_day)} → ${formatDayFr(l.end_day)}`,
          what: "Congés payés",
          status: l.status,
          note: l.note,
        })),
    ].sort((a, b) => a.when.localeCompare(b.when));
    return { start, end, items };
  });
  const upcoming = availabilities.filter((a) => a.day >= todayISO());
  const name =
    session?.role === "employee"
      ? session.name
      : employees.find((e) => e.id === employeeId)?.first_name ?? "";

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Indisponibilités &amp; congés</h1>
        <p className="text-sm text-slate-500">
          {session?.role === "admin"
            ? "Vue administrateur : vous pouvez saisir pour n'importe quel salarié."
            : `Bonjour ${name}, indiquez ici vos indisponibilités et vos demandes de congés.`}
        </p>
      </div>

      {session?.role === "admin" && (
        <form className="card flex flex-wrap items-end gap-3" method="get">
          <div className="flex-1">
            <label className="label" htmlFor="salarie">
              Salarié
            </label>
            <select id="salarie" name="salarie" className="field" defaultValue={employeeId}>
              {employees
                .filter((employee) => canAccess(employee, todayISO()) || employee.id === employeeId)
                .map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.first_name}
                </option>
              ))}
            </select>
          </div>
          <button className="btn-ghost" type="submit">
            Afficher
          </button>
        </form>
      )}

      <section className="card">
        <h2 className="mb-1 font-semibold">Récapitulatif des 4 prochaines semaines</h2>
        <p className="mb-3 text-xs text-slate-500">
          {isAdmin
            ? "Toutes les demandes de l'équipe. Les congés en attente ne bloquent pas encore le planning."
            : "Vos indisponibilités sont prises en compte automatiquement ; les congés payés attendent la validation de la direction."}
        </p>
        <div className="space-y-3">
          {weeks.map((week) => (
            <div key={week.start}>
              <h3 className="text-sm font-semibold text-slate-600">
                Semaine du {formatDayShortFr(week.start)} au {formatDayShortFr(week.end)}
              </h3>
              <ul className="mt-1 divide-y divide-slate-100">
                {week.items.map((item) => (
                  <li key={item.key} className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-sm">
                    <span>
                      {item.who && <span className="font-medium">{item.who} — </span>}
                      {item.when} · {item.what}
                      {item.note && <span className="text-slate-500"> ({item.note})</span>}
                    </span>
                    <span
                      className={`chip ${
                        item.status === "auto"
                          ? "bg-slate-100 text-slate-600"
                          : STATUS_STYLE[item.status]
                      }`}
                    >
                      {item.status === "auto" ? "Pris en compte" : STATUS_LABEL[item.status]}
                    </span>
                  </li>
                ))}
                {week.items.length === 0 && (
                  <li className="py-1.5 text-sm text-slate-400">Rien à signaler.</li>
                )}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">Ajouter une indisponibilité</h2>
        <ActionForm action={addAvailability} className="space-y-3">
          <input type="hidden" name="employee_id" value={employeeId} />
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="day">
                Date
              </label>
              <input id="day" type="date" name="day" className="field" min={todayISO()} required />
            </div>
            <div>
              <label className="label" htmlFor="service">
                Concerne
              </label>
              <select id="service" name="service" className="field" defaultValue="jour">
                <option value="jour">Toute la journée</option>
                <option value="midi">Le midi</option>
                <option value="soir">Le soir</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="reason">
                Motif (facultatif)
              </label>
              <input id="reason" name="reason" className="field" placeholder="Rendez-vous…" />
            </div>
          </div>
          <SubmitButton>Enregistrer</SubmitButton>
        </ActionForm>

        <ul className="mt-4 divide-y divide-slate-100">
          {upcoming.map((item: Availability) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2">
              <div>
                <span className="font-medium">{formatDayFr(item.day, true)}</span>
                <span className="ml-2 text-sm text-slate-500">
                  {item.service ? `service du ${item.service}` : "journée entière"}
                  {item.reason ? ` · ${item.reason}` : ""}
                </span>
              </div>
              <ActionForm action={deleteAvailability} quiet>
                <input type="hidden" name="id" value={item.id} />
                <SubmitButton className="btn-danger btn-sm">Retirer</SubmitButton>
              </ActionForm>
            </li>
          ))}
          {upcoming.length === 0 && (
            <li className="py-2 text-sm text-slate-500">Aucune indisponibilité à venir.</li>
          )}
        </ul>
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">Demander des congés payés</h2>
        <ActionForm action={requestLeave} className="space-y-3">
          <input type="hidden" name="employee_id" value={employeeId} />
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="start_day">
                Du
              </label>
              <input id="start_day" type="date" name="start_day" className="field" required />
            </div>
            <div>
              <label className="label" htmlFor="end_day">
                Au
              </label>
              <input id="end_day" type="date" name="end_day" className="field" required />
            </div>
            <div>
              <label className="label" htmlFor="note">
                Message (facultatif)
              </label>
              <input id="note" name="note" className="field" />
            </div>
          </div>
          <SubmitButton>Envoyer la demande</SubmitButton>
        </ActionForm>

        <ul className="mt-4 divide-y divide-slate-100">
          {leaves.map((leave: LeaveRequest) => (
            <li key={leave.id} className="flex items-center justify-between gap-3 py-2">
              <div>
                <span className="font-medium">
                  {formatDayFr(leave.start_day)} → {formatDayFr(leave.end_day, true)}
                </span>
                <span className={`ml-2 chip ${STATUS_STYLE[leave.status]}`}>
                  {STATUS_LABEL[leave.status]}
                </span>
                {leave.note && <span className="ml-2 text-sm text-slate-500">{leave.note}</span>}
              </div>
              {(leave.status === "pending" || session?.role === "admin") && (
                <ActionForm action={cancelLeave} quiet>
                  <input type="hidden" name="id" value={leave.id} />
                  <SubmitButton className="btn-danger btn-sm" confirm="Annuler cette demande ?">
                    Annuler
                  </SubmitButton>
                </ActionForm>
              )}
            </li>
          ))}
          {leaves.length === 0 && <li className="py-2 text-sm text-slate-500">Aucune demande.</li>}
        </ul>
      </section>
    </div>
  );
}
