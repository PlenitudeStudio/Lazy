import { getSession } from "@/lib/auth";
import { listAvailabilitiesFor, listEmployees, listLeavesFor } from "@/lib/queries";
import { addAvailability, cancelLeave, deleteAvailability, requestLeave } from "@/actions/employee";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { formatDayFr, todayISO } from "@/lib/time";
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
  const employees = await listEmployees(true);

  const employeeId =
    session?.role === "employee" ? session.id : params.salarie || employees[0]?.id || "";

  if (!employeeId) {
    return (
      <div className="card">
        <p className="text-sm text-slate-500">
          Aucun salarié enregistré. Ajoutez votre équipe dans Admin → Personnel.
        </p>
      </div>
    );
  }

  const [availabilities, leaves] = await Promise.all([
    listAvailabilitiesFor(employeeId),
    listLeavesFor(employeeId),
  ]);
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
              {employees.map((employee) => (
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
