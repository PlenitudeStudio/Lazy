import { listEmployees, listWeekBalances } from "@/lib/queries";
import { deleteEmployee, saveEmployee } from "@/actions/admin";
import { formatDayShortFr, formatDelta, formatHours, todayISO } from "@/lib/time";
import { countedWeeks, currentBalance } from "@/lib/hours";
import { Employee, SKILL_LABEL, WEEKDAY_LABEL } from "@/lib/types";
import { EmployeeForm } from "./EmployeeForm";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const [allEmployees, balances] = await Promise.all([listEmployees(), listWeekBalances()]);
  const today = todayISO();
  // contrat terminé : la fiche passe dans « Anciens salariés », historique conservé
  const ended = (employee: Employee) => Boolean(employee.contract_end && employee.contract_end < today);
  const employees = allEmployees.filter((employee) => !ended(employee));
  const former = allEmployees.filter(ended);

  const row = (employee: Employee) => (
            <li key={employee.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{employee.first_name}</span>
                  <span className="chip bg-slate-100 text-slate-600">
                    {formatHours(employee.contract_hours)}/sem
                  </span>
                  {!employee.is_active && (
                    <span className="chip bg-slate-200 text-slate-600">inactif</span>
                  )}
                  {employee.contract_start && employee.contract_start > today && (
                    <span className="chip bg-brand-50 text-brand-700">
                      arrive le {formatDayShortFr(employee.contract_start)}
                    </span>
                  )}
                  {employee.contract_end && (
                    <span className="chip bg-slate-200 text-slate-700">
                      {ended(employee) ? "parti le" : "jusqu'au"} {formatDayShortFr(employee.contract_end)}
                    </span>
                  )}
                  {!employee.pin_hash && !ended(employee) && (
                    <span className="chip bg-amber-100 text-amber-800">code à définir</span>
                  )}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {employee.skills.length > 0
                    ? employee.skills.map((s) => SKILL_LABEL[s]).join(" · ")
                    : "aucune compétence renseignée"}
                  {employee.fixed_rest_days.length > 0 &&
                    ` · repos ${employee.fixed_rest_days
                      .map((d) => WEEKDAY_LABEL[d].slice(0, 3))
                      .join(", ")}${employee.respect_fixed_rest ? "" : " (non pris en compte)"}`}
                  {` · compteur ${formatDelta(currentBalance(employee, balances))}`}
                  {countedWeeks(balances, employee.id) > 0 &&
                    ` (départ ${formatDelta(employee.hours_balance)} + ${countedWeeks(
                      balances,
                      employee.id,
                    )} semaine(s) publiée(s))`}
                </div>
              </div>
              <EmployeeForm
                employee={employee}
                saveEmployee={saveEmployee}
                deleteEmployee={deleteEmployee}
                label="Modifier"
                buttonClassName="btn-ghost btn-sm"
              />
            </li>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Personnel</h1>
          <p className="text-sm text-slate-500">
            Prénoms, contrats, compétences et codes d&apos;accès.
          </p>
        </div>
        <EmployeeForm
          saveEmployee={saveEmployee}
          deleteEmployee={deleteEmployee}
          label="+ Ajouter un salarié"
          buttonClassName="btn-primary"
        />
      </div>

      <div className="card">
        <ul className="divide-y divide-slate-100">
          {employees.map(row)}
          {employees.length === 0 && (
            <li className="py-3 text-sm text-slate-500">
              Aucun salarié pour l&apos;instant : commencez par ajouter votre équipe.
            </li>
          )}
        </ul>
      </div>

      {former.length > 0 && (
        <details className="card">
          <summary className="cursor-pointer text-lg font-bold">
            <span className="font-display">Anciens salariés</span>{" "}
            <span className="text-sm font-normal text-slate-500">({former.length})</span>
          </summary>
          <p className="mt-1 text-xs text-slate-500">
            Contrat terminé : plus d&apos;accès à l&apos;application, absents des plannings suivants.
            Leur historique d&apos;heures reste conservé.
          </p>
          <ul className="divide-y divide-slate-100">{former.map(row)}</ul>
        </details>
      )}
    </div>
  );
}
