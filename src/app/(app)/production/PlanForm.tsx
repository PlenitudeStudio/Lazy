"use client";

import { useMemo, useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { ActionState } from "@/lib/form";
import { Product, Recipe } from "@/lib/types";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

export type PlannedRecipe = { times: number };
export type PlannedProduct = { quantity: number };

export function PlanForm({
  day,
  recipes,
  products,
  planned,
  plannedProducts,
  doneRecipes,
  doneProducts,
  ingredients,
  savePlan,
}: {
  day: string;
  recipes: Recipe[];
  products: Product[];
  /** Ce qui reste à faire : la case est cochée. */
  planned: Record<string, PlannedRecipe>;
  plannedProducts: Record<string, PlannedProduct>;
  /** Ce qui est déjà fait aujourd'hui : simple rappel, la case reste libre. */
  doneRecipes: Record<string, number>;
  doneProducts: Record<string, number>;
  ingredients: Record<string, string>;
  savePlan: Action;
}) {
  const [checked, setChecked] = useState<Record<string, boolean>>(
    Object.fromEntries(recipes.map((recipe) => [recipe.id, Boolean(planned[recipe.id])])),
  );
  const [restock, setRestock] = useState<Record<string, boolean>>(
    Object.fromEntries(products.map((product) => [product.id, Boolean(plannedProducts[product.id])])),
  );
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");

  const categories = useMemo(
    () =>
      Array.from(
        new Set(products.map((product) => product.category).filter((name): name is string => Boolean(name))),
      ).sort((a, b) => a.localeCompare(b, "fr")),
    [products],
  );

  const visibleProducts = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return products.filter((product) => {
      // un produit coché, ou déjà remonté aujourd'hui, reste visible hors filtre
      if (restock[product.id] || doneProducts[product.id]) return true;
      if (needle && !product.name.toLowerCase().includes(needle)) return false;
      if (category && (product.category ?? "") !== category) return false;
      return true;
    });
  }, [products, search, category, restock, doneProducts]);

  const restockCount = Object.values(restock).filter(Boolean).length;

  return (
    <ActionForm action={savePlan} className="space-y-4">
      <input type="hidden" name="day" value={day} />

      <section className="card space-y-3">
        <h2 className="font-semibold">Recettes à réaliser</h2>
        <ul className="divide-y divide-slate-100">
          {recipes.map((recipe) => {
            const already = planned[recipe.id];
            const doneTimes = doneRecipes[recipe.id] ?? 0;
            return (
              <li key={recipe.id} className="flex items-start gap-3 py-3">
                <input
                  type="checkbox"
                  name="recipe"
                  value={recipe.id}
                  id={`recipe-${recipe.id}`}
                  className="mt-1 h-5 w-5 shrink-0"
                  checked={checked[recipe.id] ?? false}
                  onChange={(event) =>
                    setChecked((current) => ({ ...current, [recipe.id]: event.target.checked }))
                  }
                />
                <label htmlFor={`recipe-${recipe.id}`} className="min-w-0 flex-1 cursor-pointer">
                  <span className="font-medium">{recipe.name}</span>
                  {recipe.category && (
                    <span className="ml-2 chip bg-slate-100 text-slate-600">{recipe.category}</span>
                  )}
                  {doneTimes > 0 && (
                    <span className="ml-2 chip bg-emerald-100 text-emerald-700">
                      déjà réalisée ×{doneTimes}
                    </span>
                  )}
                  <span className="block text-xs text-slate-500">
                    {ingredients[recipe.id] || "aucun ingrédient renseigné"}
                  </span>
                </label>
                <div className="flex w-20 shrink-0 items-center gap-1">
                  <span className="text-sm text-slate-400">×</span>
                  <label className="sr-only" htmlFor={`times-${recipe.id}`}>
                    Nombre de fois
                  </label>
                  <input
                    id={`times-${recipe.id}`}
                    name={`times_${recipe.id}`}
                    type="number"
                    step="0.25"
                    min="0.25"
                    className="field min-w-0 px-2 py-1.5 text-sm"
                    defaultValue={already?.times}
                    placeholder="1"
                  />
                </div>
              </li>
            );
          })}
          {recipes.length === 0 && (
            <li className="py-2 text-sm text-slate-500">
              Aucune recette disponible. L&apos;administrateur les crée dans Admin → Recettes.
            </li>
          )}
        </ul>
      </section>

      <section className="card space-y-3">
        <div>
          <h2 className="font-semibold">Remontée de cave</h2>
          <p className="text-xs text-slate-500">
            Ce qui devra être remonté de la réserve. Le stock ne bougera qu&apos;au moment où la
            remontée sera validée. Un produit déjà remonté peut être recoché pour en remonter à
            nouveau dans la journée.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="restock-search">
              Rechercher un produit
            </label>
            <input
              id="restock-search"
              className="field"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nom du produit"
            />
          </div>
          <div>
            <label className="label" htmlFor="restock-category">
              Catégorie
            </label>
            <select
              id="restock-category"
              className="field"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">Toutes</option>
              {categories.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <ul className="divide-y divide-slate-100">
          {visibleProducts.map((product) => {
            const already = plannedProducts[product.id];
            const doneQuantity = doneProducts[product.id] ?? 0;
            return (
              <li key={product.id} className="flex items-center gap-3 py-2.5">
                <input
                  type="checkbox"
                  name="product"
                  value={product.id}
                  id={`product-${product.id}`}
                  className="h-5 w-5 shrink-0"
                  checked={restock[product.id] ?? false}
                  onChange={(event) =>
                    setRestock((current) => ({ ...current, [product.id]: event.target.checked }))
                  }
                />
                <label htmlFor={`product-${product.id}`} className="min-w-0 flex-1 cursor-pointer">
                  <span className="font-medium">{product.name}</span>
                  {doneQuantity > 0 && (
                    <span className="ml-2 chip bg-emerald-100 text-emerald-700">
                      déjà remonté : {doneQuantity} {product.unit}
                    </span>
                  )}
                  <span className="block text-xs text-slate-500">
                    stock {product.quantity} {product.unit}
                    {product.category ? ` · ${product.category}` : ""}
                  </span>
                </label>
                <div className="flex w-24 shrink-0 items-center gap-1">
                  <label className="sr-only" htmlFor={`restock-qty-${product.id}`}>
                    Quantité à remonter
                  </label>
                  <input
                    id={`restock-qty-${product.id}`}
                    name={`restock_qty_${product.id}`}
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="field min-w-0 px-2 py-1.5 text-sm"
                    defaultValue={already?.quantity}
                    placeholder="1"
                  />
                  <span className="shrink-0 text-xs text-slate-400">{product.unit}</span>
                </div>
              </li>
            );
          })}
          {visibleProducts.length === 0 && (
            <li className="py-2 text-sm text-slate-500">Aucun produit ne correspond.</li>
          )}
        </ul>
      </section>

      <div className="action-bar">
        <p className="text-sm text-slate-600">
          {Object.values(checked).filter(Boolean).length} recette(s) · {restockCount} produit(s) à
          remonter
        </p>
        <SubmitButton className="btn-primary">Valider la liste</SubmitButton>
      </div>
    </ActionForm>
  );
}
