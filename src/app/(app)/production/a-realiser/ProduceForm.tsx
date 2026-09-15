"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { ActionState } from "@/lib/form";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

export type TodoItem = {
  id: string;
  recipe_name: string;
  times: number;
  ingredients: string;
};

export function ProduceForm({
  planId,
  day,
  items,
  markProduced,
  removePlanItem,
  updatePlanItem,
  clearPlanDay,
}: {
  planId: string;
  day: string;
  items: TodoItem[];
  markProduced: Action;
  removePlanItem: Action;
  updatePlanItem: Action;
  clearPlanDay: Action;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <div className="space-y-3">
      <ActionForm action={markProduced} className="space-y-3">
        <input type="hidden" name="plan_id" value={planId} />
        {items.length === 0 && (
          <p className="text-sm text-emerald-700">Tout est réalisé pour cette journée.</p>
        )}
        <ul className="divide-y divide-slate-100">
          {items.map((item) => (
            <li key={item.id} className="flex items-start gap-3 py-3">
              <input
                type="checkbox"
                name="item"
                value={item.id}
                id={`item-${item.id}`}
                className="mt-1 h-5 w-5 shrink-0"
              />
              <label htmlFor={`item-${item.id}`} className="min-w-0 flex-1 cursor-pointer">
                <span className="font-medium">{item.recipe_name}</span>
                {item.times !== 1 && (
                  <span className="ml-2 chip bg-brand-50 text-brand-700">× {item.times}</span>
                )}
                <span className="block text-xs text-slate-500">
                  {item.ingredients || "aucun ingrédient renseigné"}
                </span>
              </label>
            </li>
          ))}
        </ul>
        {items.length > 0 && (
          <SubmitButton
            className="btn-primary w-full"
            confirm="Enregistrer ces recettes comme réalisées ? Le stock sera mis à jour."
          >
            Valider ce qui a été fait
          </SubmitButton>
        )}
      </ActionForm>

      {items.length > 0 && (
        <div className="border-t border-slate-100 pt-3">
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={() => setEditing((current) => !current)}
            aria-expanded={editing}
          >
            {editing ? "Terminer la modification" : "Modifier la liste"}
          </button>

          {editing && (
            <div className="mt-3 space-y-3 rounded-xl bg-slate-50 p-3">
              <p className="text-xs text-slate-500">
                Ajustez les quantités, retirez une recette, ou ajoutez-en depuis « Préparer une
                journée ».
              </p>

              <ul className="space-y-2">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center gap-2 rounded-lg bg-white p-2"
                  >
                    <span className="w-full text-sm font-medium sm:w-auto sm:flex-1">
                      {item.recipe_name}
                    </span>

                    <ActionForm action={updatePlanItem} className="flex items-center gap-1" quiet>
                      <input type="hidden" name="id" value={item.id} />
                      <span className="text-sm text-slate-400">×</span>
                      <label className="sr-only" htmlFor={`times-${item.id}`}>
                        Nombre de fois pour {item.recipe_name}
                      </label>
                      <input
                        id={`times-${item.id}`}
                        name="times"
                        type="number"
                        step="0.25"
                        min="0.25"
                        defaultValue={item.times}
                        className="field w-20 px-2 py-1.5 text-sm"
                      />
                      <SubmitButton className="btn-ghost btn-sm">Enregistrer</SubmitButton>
                    </ActionForm>

                    <ActionForm action={removePlanItem} quiet>
                      <input type="hidden" name="id" value={item.id} />
                      <SubmitButton className="btn-danger btn-sm">Retirer</SubmitButton>
                    </ActionForm>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                <Link href={`/production?jour=${day}`} className="btn-ghost btn-sm">
                  Ajouter des recettes
                </Link>
                <ActionForm action={clearPlanDay} quiet>
                  <input type="hidden" name="plan_id" value={planId} />
                  <SubmitButton
                    className="btn-danger btn-sm"
                    confirm="Supprimer toutes les recettes restantes de cette journée ?"
                  >
                    Supprimer la liste
                  </SubmitButton>
                </ActionForm>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
