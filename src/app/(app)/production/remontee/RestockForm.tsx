"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { ActionState } from "@/lib/form";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

export type RestockLine = {
  id: string;
  product_name: string;
  quantity: number;
  unit: string;
  category: string | null;
  available: number;
};

export function RestockForm({
  planId,
  day,
  items,
  markRestocked,
  updateRestockItem,
  removeRestockItem,
  clearRestockDay,
}: {
  planId: string;
  day: string;
  items: RestockLine[];
  markRestocked: Action;
  updateRestockItem: Action;
  removeRestockItem: Action;
  clearRestockDay: Action;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <div className="space-y-3">
      <ActionForm action={markRestocked} className="space-y-3">
        <input type="hidden" name="plan_id" value={planId} />
        {items.length === 0 && (
          <p className="text-sm text-emerald-700">Tout est remonté pour cette journée.</p>
        )}
        <ul className="divide-y divide-slate-100">
          {items.map((item) => (
            <li key={item.id} className="flex items-start gap-3 py-3">
              <input
                type="checkbox"
                name="item"
                value={item.id}
                id={`restock-${item.id}`}
                className="mt-1 h-5 w-5 shrink-0"
              />
              <label htmlFor={`restock-${item.id}`} className="min-w-0 flex-1 cursor-pointer">
                <span className="font-medium">{item.product_name}</span>
                <span className="ml-2 chip bg-brand-50 text-brand-700">
                  {item.quantity} {item.unit}
                </span>
                <span className="block text-xs text-slate-500">
                  réserve : {item.available} {item.unit}
                  {item.available < item.quantity && (
                    <span className="ml-2 text-amber-700">quantité insuffisante en stock</span>
                  )}
                  {item.category ? ` · ${item.category}` : ""}
                </span>
              </label>
            </li>
          ))}
        </ul>
        {items.length > 0 && (
          <SubmitButton
            className="btn-primary w-full"
            confirm="Enregistrer ces produits comme remontés ? Ils seront retirés du stock."
          >
            Valider la remontée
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
              <ul className="space-y-2">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center gap-2 rounded-lg bg-white p-2"
                  >
                    <span className="w-full text-sm font-medium sm:w-auto sm:flex-1">
                      {item.product_name}
                    </span>

                    <ActionForm action={updateRestockItem} className="flex items-center gap-1" quiet>
                      <input type="hidden" name="id" value={item.id} />
                      <label className="sr-only" htmlFor={`qty-${item.id}`}>
                        Quantité pour {item.product_name}
                      </label>
                      <input
                        id={`qty-${item.id}`}
                        name="quantity"
                        type="number"
                        step="0.01"
                        min="0.01"
                        defaultValue={item.quantity}
                        className="field w-20 px-2 py-1.5 text-sm"
                      />
                      <span className="text-xs text-slate-400">{item.unit}</span>
                      <SubmitButton className="btn-ghost btn-sm">Enregistrer</SubmitButton>
                    </ActionForm>

                    <ActionForm action={removeRestockItem} quiet>
                      <input type="hidden" name="id" value={item.id} />
                      <SubmitButton className="btn-danger btn-sm">Retirer</SubmitButton>
                    </ActionForm>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3">
                <Link href={`/production?jour=${day}`} className="btn-ghost btn-sm">
                  Ajouter des produits
                </Link>
                <ActionForm action={clearRestockDay} quiet>
                  <input type="hidden" name="plan_id" value={planId} />
                  <SubmitButton
                    className="btn-danger btn-sm"
                    confirm="Supprimer toute la remontée restante de cette journée ?"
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
