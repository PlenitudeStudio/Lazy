"use client";

import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Modal } from "@/components/Modal";
import { ActionState } from "@/lib/form";
import { ROLES, ROLE_LABEL, Service, Shift } from "@/lib/types";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

const SERVICE_LABEL: Record<Service, string> = { midi: "Midi", soir: "Soir" };

export function CellEditor({
  weekStart,
  employeeId,
  employeeName,
  day,
  dayLabel,
  shifts,
  defaults,
  saveCell,
  children,
}: {
  weekStart: string;
  employeeId: string;
  employeeName: string;
  day: string;
  dayLabel: string;
  shifts: Shift[];
  defaults: Record<Service, { start: string; end: string } | null>;
  saveCell: Action;
  children: React.ReactNode;
}) {
  return (
    <Modal
      title={`${employeeName} — ${dayLabel}`}
      label={children}
      buttonClassName="w-full rounded-lg px-1 py-1 text-left transition hover:bg-brand-50"
    >
      <ActionForm action={saveCell} className="space-y-4">
        <input type="hidden" name="week_start" value={weekStart} />
        <input type="hidden" name="employee_id" value={employeeId} />
        <input type="hidden" name="day" value={day} />

        {(["midi", "soir"] as Service[]).map((service) => {
          const existing = shifts.find((s) => s.service === service);
          const fallback = defaults[service];
          return (
            <fieldset key={service} className="rounded-xl border border-slate-200 p-3">
              <legend className="px-1">
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    name={`${service}_enabled`}
                    defaultChecked={Boolean(existing)}
                    className="h-4 w-4"
                  />
                  {SERVICE_LABEL[service]}
                </label>
              </legend>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Début</label>
                  <input
                    type="time"
                    name={`${service}_start`}
                    className="field"
                    defaultValue={existing?.start_time ?? fallback?.start ?? ""}
                  />
                </div>
                <div>
                  <label className="label">Fin</label>
                  <input
                    type="time"
                    name={`${service}_end`}
                    className="field"
                    defaultValue={existing?.end_time ?? fallback?.end ?? ""}
                  />
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Poste</label>
                  <select
                    name={`${service}_role`}
                    className="field"
                    defaultValue={existing?.role ?? "salle"}
                  >
                    {ROLES.map((role) => (
                      <option key={role} value={role}>
                        {ROLE_LABEL[role]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Note</label>
                  <input
                    name={`${service}_note`}
                    className="field"
                    defaultValue={existing?.note ?? ""}
                    placeholder="Livraison…"
                  />
                </div>
              </div>
            </fieldset>
          );
        })}

        <p className="text-xs text-slate-500">
          Décochez les deux services pour libérer la journée. Une case modifiée à la main est conservée
          lors des prochaines générations.
        </p>
        <SubmitButton className="btn-primary w-full">Enregistrer</SubmitButton>
      </ActionForm>
    </Modal>
  );
}
