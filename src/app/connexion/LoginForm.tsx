"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { ActionState } from "@/lib/form";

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

  return (
    <div className="card">
      <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
        {(["employee", "admin"] as const).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
              tab === value ? "bg-white text-brand-600 shadow-sm" : "text-slate-500"
            }`}
          >
            {value === "employee" ? "Personnel" : "Administrateur"}
          </button>
        ))}
      </div>

      {tab === "employee" ? (
        <ActionForm action={loginEmployee} className="space-y-4">
          <div>
            <label className="label" htmlFor="employee_id">
              Votre prénom
            </label>
            <select id="employee_id" name="employee_id" className="field" required>
              <option value="">Choisir…</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.first_name}
                </option>
              ))}
            </select>
            {employees.length === 0 && (
              <p className="mt-2 text-sm text-slate-500">
                Aucun salarié enregistré : connectez-vous en administrateur pour créer l&apos;équipe.
              </p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="pin">
              Code à 4 chiffres
            </label>
            <input
              id="pin"
              name="pin"
              className="field tracking-[0.5em]"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={4}
              autoComplete="off"
              required
            />
          </div>
          <SubmitButton className="btn-primary w-full">Se connecter</SubmitButton>
        </ActionForm>
      ) : (
        <ActionForm action={loginAdmin} className="space-y-4">
          <div>
            <label className="label" htmlFor="password">
              Mot de passe administrateur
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
