"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { ActionState } from "@/lib/form";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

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

  const press = (digit: string) => setPin((current) => (current.length < 4 ? current + digit : current));
  const erase = () => setPin((current) => current.slice(0, -1));

  return (
    // le code part avec le formulaire puis s'efface : en cas d'erreur on
    // ressaisit directement, sans devoir vider les points un à un
    <div className="space-y-6" onSubmit={() => setTimeout(() => setPin(""), 0)}>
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

          <div className={`space-y-4 transition ${employeeId ? "" : "pointer-events-none opacity-40"}`}>
            <div className="flex flex-col items-center gap-2.5">
              <p className="text-sm text-slate-500">Votre code à 4 chiffres</p>
              <div role="img" aria-label={`${pin.length} chiffre(s) saisi(s) sur 4`} className="flex gap-3.5">
                {[0, 1, 2, 3].map((index) => (
                  <span
                    key={index}
                    className={`h-3.5 w-3.5 rounded-full border-[1.5px] border-brand-600 ${
                      index < pin.length ? "bg-brand-600" : ""
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="mx-auto grid w-[264px] grid-cols-3 gap-2.5">
              {KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => press(key)}
                  disabled={!employeeId}
                  className="h-[52px] rounded-2xl bg-slate-50 font-display text-[22px] font-bold ring-1 ring-inset ring-slate-200 active:bg-slate-200"
                >
                  {key}
                </button>
              ))}
              <button
                type="button"
                onClick={erase}
                disabled={!employeeId}
                aria-label="Effacer le dernier chiffre"
                className="flex h-[52px] items-center justify-center rounded-2xl text-brand-600 active:bg-slate-200"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 5H9l-6 7 6 7h12z" />
                  <path d="M17 9l-5 6M12 9l5 6" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => press("0")}
                disabled={!employeeId}
                className="h-[52px] rounded-2xl bg-slate-50 font-display text-[22px] font-bold ring-1 ring-inset ring-slate-200 active:bg-slate-200"
              >
                0
              </button>
              <SubmitButton className="flex h-[52px] items-center justify-center rounded-2xl bg-brand-600 text-white disabled:opacity-50">
                <span className="sr-only">Se connecter</span>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </SubmitButton>
            </div>
          </div>
        </ActionForm>
      ) : (
        <ActionForm action={loginAdmin} className="space-y-4">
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
        </ActionForm>
      )}
    </div>
  );
}
