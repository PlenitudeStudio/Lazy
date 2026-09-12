"use client";

import { useMemo, useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { ActionState } from "@/lib/form";
import { Product, Supplier } from "@/lib/types";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

function ProductRow({
  product,
  supplierName,
  addStock,
  removeStock,
}: {
  product: Product;
  supplierName: string;
  addStock: Action;
  removeStock: Action;
}) {
  const low = product.quantity < product.min_quantity;
  const hasPack = product.pack_size > 1;

  return (
    <li className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{product.name}</span>
          {low && <span className="chip bg-red-100 text-red-700">à commander</span>}
        </div>
        <div className="text-xs text-slate-500">
          Stock&nbsp;: <span className="font-semibold text-slate-700">{product.quantity}</span>{" "}
          {product.unit} · seuil {product.min_quantity} {product.unit} · {supplierName}
          {hasPack && ` · ${product.pack_label} de ${product.pack_size} ${product.unit}`}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <ActionForm action={removeStock} className="flex items-center gap-1" quiet>
          <input type="hidden" name="product_id" value={product.id} />
          <input type="hidden" name="pack_size" value={product.pack_size} />
          <input
            name="quantity"
            className="field w-20 px-2 py-1.5 text-sm"
            type="number"
            step="0.1"
            min="0"
            defaultValue={1}
            aria-label={`Quantité sortie ${product.name}`}
          />
          {hasPack && (
            <select name="mode" className="field w-24 px-2 py-1.5 text-sm" defaultValue="unit">
              <option value="unit">{product.unit}</option>
              <option value="pack">{product.pack_label}</option>
            </select>
          )}
          <SubmitButton className="btn-danger btn-sm">− Sortie</SubmitButton>
        </ActionForm>

        <ActionForm action={addStock} className="flex items-center gap-1" quiet>
          <input type="hidden" name="product_id" value={product.id} />
          <input type="hidden" name="pack_size" value={product.pack_size} />
          <input
            name="quantity"
            className="field w-20 px-2 py-1.5 text-sm"
            type="number"
            step="0.1"
            min="0"
            defaultValue={hasPack ? 1 : 1}
            aria-label={`Quantité reçue ${product.name}`}
          />
          {hasPack && (
            <select name="mode" className="field w-24 px-2 py-1.5 text-sm" defaultValue="pack">
              <option value="pack">{product.pack_label}</option>
              <option value="unit">{product.unit}</option>
            </select>
          )}
          <SubmitButton className="btn-ghost btn-sm">+ Réception</SubmitButton>
        </ActionForm>
      </div>
    </li>
  );
}

export function StockList({
  products,
  suppliers,
  addStock,
  removeStock,
}: {
  products: Product[];
  suppliers: Supplier[];
  addStock: Action;
  removeStock: Action;
}) {
  const [search, setSearch] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [onlyLow, setOnlyLow] = useState(false);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return products.filter((product) => {
      if (needle && !product.name.toLowerCase().includes(needle)) return false;
      if (supplierId && product.supplier_id !== supplierId) return false;
      if (onlyLow && product.quantity >= product.min_quantity) return false;
      return true;
    });
  }, [products, search, supplierId, onlyLow]);

  const grouped = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const product of filtered) {
      const key = product.supplier_id ?? "";
      map.set(key, [...(map.get(key) ?? []), product]);
    }
    return Array.from(map.entries()).sort((a, b) =>
      supplierName(a[0]).localeCompare(supplierName(b[0]), "fr"),
    );
    function supplierName(id: string) {
      return suppliers.find((s) => s.id === id)?.name ?? "Sans fournisseur";
    }
  }, [filtered, suppliers]);

  return (
    <div className="space-y-4">
      <div className="card grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-1">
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
          <label className="label" htmlFor="supplier">
            Fournisseur
          </label>
          <select
            id="supplier"
            className="field"
            value={supplierId}
            onChange={(event) => setSupplierId(event.target.value)}
          >
            <option value="">Tous</option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-end gap-2 pb-2 text-sm font-medium">
          <input
            type="checkbox"
            className="h-4 w-4"
            checked={onlyLow}
            onChange={(event) => setOnlyLow(event.target.checked)}
          />
          Uniquement sous le seuil
        </label>
      </div>

      {grouped.map(([id, items]) => (
        <section key={id || "none"} className="card">
          <h2 className="mb-1 font-semibold">
            {suppliers.find((s) => s.id === id)?.name ?? "Sans fournisseur"}
          </h2>
          <ul className="divide-y divide-slate-100">
            {items.map((product) => (
              <ProductRow
                key={product.id}
                product={product}
                supplierName={suppliers.find((s) => s.id === product.supplier_id)?.name ?? "Sans fournisseur"}
                addStock={addStock}
                removeStock={removeStock}
              />
            ))}
          </ul>
        </section>
      ))}

      {filtered.length === 0 && (
        <p className="card text-sm text-slate-500">Aucun produit ne correspond à cette recherche.</p>
      )}
    </div>
  );
}
