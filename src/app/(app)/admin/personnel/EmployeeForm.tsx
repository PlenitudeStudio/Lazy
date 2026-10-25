"use client";

import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { DayPicker } from "@/components/DayPicker";
import { Modal } from "@/components/Modal";
import { ActionState } from "@/lib/form";
import { Employee, SKILLS, SKILL_LABEL } from "@/lib/types";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

export function EmployeeForm({
  employee,
  saveEmployee,
  deleteEmployee,
  label,
  buttonClassName,
}: {
  employee?: Employee;
  saveEmployee: Action;
  deleteEmployee: Action;
  label: React.ReactNode;
  buttonClassName?: string;
}) {
  return (
    <Modal
      title={employee ? `Modifier ${employee.first_name}` : "Nouveau salarié"}
      label={label}
      buttonClassName={buttonClassName}
    >
      <ActionForm action={saveEmployee} className="space-y-4" closeOnSuccess>
        {employee && <input type="hidden" name="id" value={employee.id} />}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Prénom</label>
            <input name="first_name" className="field" defaultValue={employee?.first_name ?? ""} required />
          </div>
          <div>
            <label className="label">Contrat (heures / semaine)</label>
            <input
              name="contract_hours"
              className="field"
              type="number"
              step="0.5"
              min="0"
              defaultValue={employee?.contract_hours ?? 35}
              required
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="min-w-0">
            <label className="label" htmlFor={`contract_start-${employee?.id ?? "new"}`}>
              Début de contrat
            </label>
            <input
              id={`contract_start-${employee?.id ?? "new"}`}
              name="contract_start"
              type="date"
              className="field"
              defaultValue={employee?.contract_start ?? ""}
            />
          </div>
          <div className="min-w-0">
            <label className="label" htmlFor={`contract_end-${employee?.id ?? "new"}`}>
              Fin de contrat (facultatif)
            </label>
            <input
              id={`contract_end-${employee?.id ?? "new"}`}
              name="contract_end"
              type="date"
              className="field"
              defaultValue={employee?.contract_end ?? ""}
            />
          </div>
          <p className="text-xs text-slate-500 sm:col-span-2">
            Le lendemain de la fin de contrat, le salarié ne peut plus se connecter et n&apos;apparaît
            plus sur les plannings suivants. Son historique reste conservé.
          </p>
        </div>

        <fieldset>
          <legend className="label">Compétences</legend>
          <div className="flex flex-wrap gap-1.5">
            {SKILLS.map((skill) => (
              <label
                key={skill}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-medium has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-700"
              >
                <input
                  type="checkbox"
                  name="skills"
                  value={skill}
                  defaultChecked={employee?.skills.includes(skill) ?? false}
                  className="h-4 w-4"
                />
                {SKILL_LABEL[skill]}
              </label>
            ))}
          </div>
        </fieldset>

        <DayPicker
          name="fixed_rest_days"
          selected={employee?.fixed_rest_days ?? []}
          legend="Jours de repos habituels"
        />

        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            name="respect_fixed_rest"
            defaultChecked={employee?.respect_fixed_rest ?? true}
            className="h-4 w-4"
          />
          Tenir compte des jours de repos habituels dans la génération
        </label>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label">Code PIN (4 chiffres)</label>
            <input
              name="pin"
              className="field"
              inputMode="numeric"
              maxLength={4}
              placeholder={employee?.pin_hash ? "inchangé" : "ex. 1234"}
            />
          </div>
          <div>
            <label className="label">Compteur de départ</label>
            <input
              name="hours_balance"
              className="field"
              type="number"
              step="0.25"
              defaultValue={employee?.hours_balance ?? 0}
            />
            <p className="mt-1 text-xs text-slate-500">
              Heures d&apos;avance ou de retard avant la première semaine publiée. Les
              semaines publiées s&apos;y ajoutent toutes seules.
            </p>
          </div>
          <div>
            <label className="label">Ordre d&apos;affichage</label>
            <input
              name="sort_order"
              className="field"
              type="number"
              defaultValue={employee?.sort_order ?? 0}
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            name="is_active"
            defaultChecked={employee?.is_active ?? true}
            className="h-4 w-4"
          />
          Salarié actif (apparaît dans le planning)
        </label>

        <SubmitButton className="btn-primary w-full">Enregistrer</SubmitButton>
      </ActionForm>

      {employee && (
        <ActionForm action={deleteEmployee} className="mt-3 border-t border-slate-100 pt-3" closeOnSuccess>
          <input type="hidden" name="id" value={employee.id} />
          <SubmitButton
            className="btn-danger w-full"
            confirm={`Supprimer définitivement ${employee.first_name} ? Ses plannings et indisponibilités seront effacés. Pour un départ, indiquez plutôt la fin de contrat : l'historique des heures est conservé.`}
          >
            Supprimer ce salarié
          </SubmitButton>
        </ActionForm>
      )}
    </Modal>
  );
}
