"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { ActionState } from "@/lib/form";
import { PinPad } from "./PinPad";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

export function LoginForm({
  employees,
  loginAdmin,
  loginEmployee,
}: {
  employees: { id: string; first_name: string }[];
  loginAdmin: Action;
  loginEmployee: Action;
}) {
  const [tab, setTab] = useState<"employee" | "admin">("employee");
  const [employeeId, setEmployeeId] = useState("");
  const [pin, setPin] = useState("");
  const [adminCode, setAdminCode] = useState("");
  const [typing, setTyping] = useState(false);


  return (
    // le code part avec le formulaire puis s'efface : en cas d'erreur on
    // ressaisit directement, sans devoir vider les points un à un
    <div className="space-y-6" onSubmit={() =>
        setTimeout(() => {
          setPin("");
          setAdminCode("");
        }, 0)
      }>
      <div role="group" aria-label="Type d'accès" className="flex rounded-full p-1 ring-[1.5px] ring-inset ring-brand-600">
        {(["employee", "admin"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
            className={`h-11 flex-1 rounded-full text-[15px] font-bold transition ${
              tab === value ? "bg-brand-600 text-white" : "text-brand-600"
            }`}
          >
            {value === "employee" ? "Équipe" : "Gérant"}
          </button>
        ))}
      </div>

      {tab === "employee" ? (
        <ActionForm action={loginEmployee} className="space-y-6">
          <input type="hidden" name="employee_id" value={employeeId} />
          <input type="hidden" name="pin" value={pin} />

          <fieldset className="space-y-3">
            <legend className="mb-3 w-full text-center font-display text-xl font-bold">Qui êtes-vous ?</legend>
            <div className="grid grid-cols-3 gap-2">
              {employees.map((employee) => {
                const selected = employee.id === employeeId;
                return (
                  <button
                    key={employee.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setEmployeeId(employee.id);
                      setPin("");
                    }}
                    className={`h-11 truncate rounded-2xl px-2 text-[15px] ring-[1.5px] ring-inset transition ${
                      selected
                        ? "bg-brand-600 font-bold text-white ring-brand-600"
                        : "bg-slate-50 font-medium text-slate-800 ring-slate-300"
                    }`}
                  >
                    {employee.first_name}
                  </button>
                );
              })}
            </div>
            {employees.length === 0 && (
              <p className="text-center text-sm text-slate-500">
                Aucun salarié enregistré : connectez-vous en gérant pour créer l&apos;équipe.
              </p>
            )}
          </fieldset>

          <PinPad
            value={pin}
            onChange={setPin}
            maxLength={4}
            dots={4}
            disabled={!employeeId}
            hint="Votre code à 4 chiffres"
          />
        </ActionForm>
      ) : (
        <ActionForm action={loginAdmin} className="space-y-6">
          {typing ? (
            <div className="space-y-4">
              <div>
                <label className="label" htmlFor="password">
                  Mot de passe gérant
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  className="field"
                  autoComplete="current-password"
                  required
                />
              </div>
              <SubmitButton className="btn-primary w-full">Se connecter</SubmitButton>
            </div>
          ) : (
            <>
              <input type="hidden" name="password" value={adminCode} />
              <PinPad
                value={adminCode}
                onChange={setAdminCode}
                maxLength={12}
                hint="Votre code gérant"
              />
            </>
          )}
          <button
            type="button"
            onClick={() => setTyping((current) => !current)}
            className="mx-auto block text-sm font-bold text-brand-600 underline-offset-4 hover:underline"
          >
            {typing ? "Revenir au pavé numérique" : "Mon mot de passe contient des lettres"}
          </button>
        </ActionForm>
      )}
    </div>
  );
}
