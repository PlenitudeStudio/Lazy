"use client";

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
  items,
  markProduced,
  removePlanItem,
}: {
  planId: string;
  items: TodoItem[];
  markProduced: Action;
  removePlanItem: Action;
}) {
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
      <details className="text-xs text-slate-500">
        <summary className="cursor-pointer">Retirer une recette de la liste</summary>
        <ul className="mt-2 space-y-2">
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-2">
              <span>{item.recipe_name}</span>
              <ActionForm action={removePlanItem} quiet>
                <input type="hidden" name="id" value={item.id} />
                <SubmitButton className="btn-danger btn-sm" confirm="Retirer cette recette ?">
                  Retirer
                </SubmitButton>
              </ActionForm>
            </li>
          ))}
        </ul>
      </details>
      )}
    </div>
  );
}
