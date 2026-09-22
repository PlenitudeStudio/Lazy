"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Modal } from "@/components/Modal";
import { ActionState } from "@/lib/form";
import { Product, Recipe, RecipeItem } from "@/lib/types";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

type Line = { key: string; product_id: string; quantity: string };

function newLine(): Line {
  return { key: Math.random().toString(36).slice(2), product_id: "", quantity: "" };
}

type Props = {
  recipe?: Recipe;
  items: RecipeItem[];
  products: Product[];
  saveRecipe: Action;
  deleteRecipe: Action;
  label: React.ReactNode;
  buttonClassName?: string;
};

export function RecipeForm({ label, buttonClassName, ...fields }: Props) {
  return (
    <Modal
      title={fields.recipe ? `Modifier ${fields.recipe.name}` : "Nouvelle recette"}
      label={label}
      buttonClassName={buttonClassName}
    >
      {/* Le contenu n'existe que pendant l'ouverture : les ingrédients ajoutés
          à la main disparaissent donc à la fermeture, au lieu de réapparaître
          à la création suivante. */}
      <RecipeFields {...fields} />
    </Modal>
  );
}

function RecipeFields({
  recipe,
  items,
  products,
  saveRecipe,
  deleteRecipe,
}: Omit<Props, "label" | "buttonClassName">) {
  const [lines, setLines] = useState<Line[]>(
    items.length > 0
      ? items.map((item) => ({
          key: item.id,
          product_id: item.product_id,
          quantity: String(item.quantity),
        }))
      : [newLine()],
  );

  const unitOf = (productId: string) => products.find((p) => p.id === productId)?.unit ?? "";

  return (
    <>
      <ActionForm action={saveRecipe} className="space-y-4" closeOnSuccess>
        {recipe && <input type="hidden" name="id" value={recipe.id} />}

        <div>
          <label className="label">Nom de la recette</label>
          <input
            name="name"
            className="field"
            defaultValue={recipe?.name ?? ""}
            placeholder="Sauce barbecue"
            required
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Catégorie</label>
            <input
              name="category"
              className="field"
              defaultValue={recipe?.category ?? ""}
              placeholder="Sauces, marinades…"
            />
          </div>
          <div>
            <label className="label">Ordre d&apos;affichage</label>
            <input
              name="sort_order"
              type="number"
              className="field"
              defaultValue={recipe?.sort_order ?? 0}
            />
          </div>
        </div>

        <fieldset className="rounded-xl border border-slate-200 p-3">
          <legend className="px-1 text-sm font-semibold">Ingrédients</legend>
          <p className="mb-2 text-xs text-slate-500">
            Quantité pour une réalisation, dans l&apos;unité de suivi du produit.
          </p>
          <div className="space-y-2">
            {lines.map((line, index) => (
              <div key={line.key} className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <select
                    name="ingredient_product"
                    className="field"
                    value={line.product_id}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((item, i) =>
                          i === index ? { ...item, product_id: event.target.value } : item,
                        ),
                      )
                    }
                  >
                    <option value="">Choisir un produit…</option>
                    {products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-28">
                  <input
                    name="ingredient_quantity"
                    className="field px-2"
                    type="number"
                    step="0.001"
                    min="0"
                    placeholder="0"
                    value={line.quantity}
                    onChange={(event) =>
                      setLines((current) =>
                        current.map((item, i) =>
                          i === index ? { ...item, quantity: event.target.value } : item,
                        ),
                      )
                    }
                  />
                  <span className="mt-0.5 block text-center text-[11px] text-slate-500">
                    {unitOf(line.product_id) || "unité"}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-ghost btn-sm mb-5"
                  onClick={() =>
                    setLines((current) =>
                      current.length > 1 ? current.filter((_, i) => i !== index) : [newLine()],
                    )
                  }
                  aria-label="Retirer cet ingrédient"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="btn-ghost btn-sm mt-3"
            onClick={() => setLines((current) => [...current, newLine()])}
          >
            + Ajouter un ingrédient
          </button>
        </fieldset>

        <div>
          <label className="label">Réalisation</label>
          <textarea
            name="steps"
            className="field min-h-32"
            rows={6}
            defaultValue={recipe?.steps ?? ""}
            placeholder={"1. Verser la base dans le bac\n2. Ajouter le Jack Daniel's\n3. Mélanger 2 minutes au fouet"}
          />
          <p className="mt-1 text-xs text-slate-500">
            Ces étapes s&apos;affichent à l&apos;équipe dans Procédures → Recettes.
          </p>
        </div>

        <div>
          <label className="label">Note courte</label>
          <input
            name="note"
            className="field"
            defaultValue={recipe?.note ?? ""}
            placeholder="À préparer la veille…"
          />
        </div>

        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            name="is_active"
            defaultChecked={recipe?.is_active ?? true}
            className="h-4 w-4"
          />
          Recette proposée à la cuisine
        </label>

        <SubmitButton className="btn-primary w-full">Enregistrer</SubmitButton>
      </ActionForm>

      {recipe && (
        <ActionForm
          action={deleteRecipe}
          className="mt-3 border-t border-slate-100 pt-3"
          closeOnSuccess
        >
          <input type="hidden" name="id" value={recipe.id} />
          <SubmitButton className="btn-danger w-full" confirm={`Supprimer ${recipe.name} ?`}>
            Supprimer cette recette
          </SubmitButton>
        </ActionForm>
      )}
    </>
  );
}
