"use client";

import { useMemo, useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { ActionState } from "@/lib/form";
import { Product } from "@/lib/types";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

export function InventoryForm({
  products,
  categories,
  saveInventory,
}: {
  products: Product[];
  categories: string[];
  saveInventory: Action;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [counted, setCounted] = useState<Record<string, string>>({});

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return products.filter((product) => {
      if (needle && !product.name.toLowerCase().includes(needle)) return false;
      if (category && (product.category ?? "") !== category) return false;
      return true;
    });
  }, [products, search, category]);

  const grouped = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const product of visible) {
      const key = product.category ?? "Sans catégorie";
      map.set(key, [...(map.get(key) ?? []), product]);
    }
    return Array.from(map.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], "fr"),
    );
  }, [visible]);

  const filled = Object.values(counted).filter((value) => value !== "").length;

  return (
    <ActionForm action={saveInventory} className="space-y-4">
      <div className="card grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="search">
            Rechercher
          </label>
          <input
            id="search"
            className="field"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Nom du produit"
          />
        </div>
        <div>
          <label className="label" htmlFor="category">
            Catégorie
          </label>
          <select
            id="category"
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

      {grouped.map(([name, items]) => (
        <section key={name} className="card">
          <h2 className="mb-1 font-semibold">{name}</h2>
          <ul className="divide-y divide-slate-100">
            {items.map((product) => {
              const value = counted[product.id] ?? "";
              const parsed = Number.parseFloat(value.replace(",", "."));
              const gap =
                value !== "" && Number.isFinite(parsed)
                  ? parsed - product.quantity
                  : null;
              return (
                <li
                  key={product.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <label
                    className="min-w-0 flex-1"
                    htmlFor={`qty_${product.id}`}
                  >
                    <span className="font-medium">{product.name}</span>
                    <span className="block text-xs text-slate-500">
                      stock théorique : {product.quantity} {product.unit}
                      {gap !== null && gap !== 0 && (
                        <span
                          className={
                            gap > 0
                              ? "ml-2 text-emerald-600"
                              : "ml-2 text-red-600"
                          }
                        >
                          écart {gap > 0 ? "+" : ""}
                          {Math.round(gap * 100) / 100}
                        </span>
                      )}
                      {gap === 0 && (
                        <span className="ml-2 text-slate-400">conforme</span>
                      )}
                    </span>
                  </label>
                  <input
                    id={`qty_${product.id}`}
                    name={`qty_${product.id}`}
                    className="field w-24 px-2 py-1.5 text-right"
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    placeholder={String(product.quantity)}
                    value={value}
                    onChange={(event) =>
                      setCounted((current) => ({
                        ...current,
                        [product.id]: event.target.value,
                      }))
                    }
                  />
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {visible.length === 0 && (
        <p className="card text-sm text-slate-500">
          Aucun produit ne correspond à cette recherche.
        </p>
      )}

      <div className="action-bar">
        <div>
          <p className="text-sm font-semibold">
            {filled} produit(s) comptés sur {products.length}
          </p>
          <p className="text-xs text-slate-500">
            Les produits laissés vides ne sont pas modifiés.
          </p>
        </div>
        <SubmitButton
          className="btn-primary"
          confirm="Remplacer le stock par les quantités comptées ?"
        >
          Valider l&apos;inventaire
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
