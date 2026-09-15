"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { ActionState } from "@/lib/form";
import { Recipe } from "@/lib/types";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

export type PlannedRecipe = { times: number; status: "todo" | "done" };

export function PlanForm({
  day,
  recipes,
  planned,
  ingredients,
  savePlan,
}: {
  day: string;
  recipes: Recipe[];
  planned: Record<string, PlannedRecipe>;
  ingredients: Record<string, string>;
  savePlan: Action;
}) {
  const [checked, setChecked] = useState<Record<string, boolean>>(
    Object.fromEntries(recipes.map((recipe) => [recipe.id, Boolean(planned[recipe.id])])),
  );

  return (
    <ActionForm action={savePlan} className="card space-y-3">
      <input type="hidden" name="day" value={day} />

      <ul className="divide-y divide-slate-100">
        {recipes.map((recipe) => {
          const already = planned[recipe.id];
          const isDone = already?.status === "done";
          return (
            <li key={recipe.id} className="flex items-start gap-3 py-3">
              <input
                type="checkbox"
                name="recipe"
                value={recipe.id}
                id={`recipe-${recipe.id}`}
                className="mt-1 h-5 w-5 shrink-0"
                checked={isDone ? true : (checked[recipe.id] ?? false)}
                disabled={isDone}
                onChange={(event) =>
                  setChecked((current) => ({ ...current, [recipe.id]: event.target.checked }))
                }
              />
              <label htmlFor={`recipe-${recipe.id}`} className="min-w-0 flex-1 cursor-pointer">
                <span className="font-medium">{recipe.name}</span>
                {recipe.category && (
                  <span className="ml-2 chip bg-slate-100 text-slate-600">{recipe.category}</span>
                )}
                {isDone && <span className="ml-2 chip bg-emerald-100 text-emerald-700">déjà réalisée</span>}
                <span className="block text-xs text-slate-500">
                  {ingredients[recipe.id] || "aucun ingrédient renseigné"}
                </span>
              </label>
              <div className="w-20 shrink-0">
                <label className="sr-only" htmlFor={`times-${recipe.id}`}>
                  Nombre de fois
                </label>
                <div className="flex items-center gap-1">
                  <span className="text-sm text-slate-400">×</span>
                  <input
                    id={`times-${recipe.id}`}
                    name={`times_${recipe.id}`}
                    type="number"
                    step="0.25"
                    min="0.25"
                    className="field px-2 py-1.5 text-sm"
                    defaultValue={already?.times ?? 1}
                    disabled={isDone}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {recipes.length === 0 && (
        <p className="text-sm text-slate-500">
          Aucune recette disponible. L&apos;administrateur les crée dans Admin → Production.
        </p>
      )}

      {recipes.length > 0 && (
        <SubmitButton className="btn-primary w-full">Valider la liste</SubmitButton>
      )}
    </ActionForm>
  );
}
