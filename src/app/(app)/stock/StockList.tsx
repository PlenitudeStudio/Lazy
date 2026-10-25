"use client";

import { useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { ActionForm } from "@/components/ActionForm";
import { ActionState } from "@/lib/form";
import { isLow } from "@/lib/orders";
import { Product, Supplier, WEEKDAY_LABEL } from "@/lib/types";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

/** Les deux boutons partagent la même case quantité : chacun envoie son sens. */
function MoveButtons() {
  const { pending } = useFormStatus();
  return (
    <>
      <button
        type="submit"
        name="direction"
        value="out"
        disabled={pending}
        className="btn-ghost min-h-[44px] flex-1 rounded-xl px-2"
      >
        − Sortie
      </button>
      <button
        type="submit"
        name="direction"
        value="in"
        disabled={pending}
        className="btn-dark min-h-[44px] flex-1 rounded-xl px-2"
      >
        + Réception
      </button>
    </>
  );
}

function ProductRow({ product, moveStock }: { product: Product; moveStock: Action }) {
  const low = isLow(product);
  const hasPack = product.pack_size > 1;

  return (
    <li className="space-y-2.5 rounded-2xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold">{product.name}</p>
          <p className="text-[13px] text-slate-500">
            Stock <strong className="text-slate-800">{product.quantity}</strong> {product.unit} · seuil{" "}
            {product.min_quantity} {product.unit}
            {hasPack && ` · ${product.pack_label} de ${product.pack_size}`}
          </p>
        </div>
        {low && <span className="chip shrink-0 bg-brand-600 text-white">À commander</span>}
      </div>

      <ActionForm action={moveStock} className="flex flex-wrap gap-2">
        <input type="hidden" name="product_id" value={product.id} />
        <input type="hidden" name="pack_size" value={product.pack_size} />
        <input
          name="quantity"
          className="field h-11 w-[72px] rounded-xl px-3 py-0"
          type="number"
          inputMode="decimal"
          step="0.1"
          min="0"
          placeholder="Qté"
          aria-label={`Quantité ${product.name}`}
        />
        {hasPack && (
          <select
            name="mode"
            className="field h-11 w-auto rounded-xl px-2 py-0 text-sm"
            defaultValue="unit"
            aria-label={`Unité ${product.name}`}
          >
            <option value="unit">{product.unit}</option>
            <option value="pack">{product.pack_label}</option>
          </select>
        )}
        <div className="flex min-w-[200px] flex-1 gap-2">
          <MoveButtons />
        </div>
      </ActionForm>
    </li>
  );
}

function orderInfo(supplier: Supplier | undefined): string {
  if (!supplier || supplier.order_days.length === 0) return "";
  return `commande le ${supplier.order_days.map((day) => WEEKDAY_LABEL[day].toLowerCase()).join(", ")}`;
}

export function StockList({
  products,
  suppliers,
  moveStock,
}: {
  products: Product[];
  suppliers: Supplier[];
  moveStock: Action;
}) {
  const [search, setSearch] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [onlyLow, setOnlyLow] = useState(false);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return products.filter((product) => {
      if (needle && !product.name.toLowerCase().includes(needle)) return false;
      if (supplierId && product.supplier_id !== supplierId) return false;
      if (onlyLow && !isLow(product)) return false;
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
    <div className="space-y-5">
      <div className="space-y-2">
        <label className="flex h-12 items-center gap-2.5 rounded-2xl bg-white px-3.5 text-slate-500 ring-[1.5px] ring-inset ring-slate-300 focus-within:ring-brand-500">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4 4" />
          </svg>
          <span className="sr-only">Rechercher un produit</span>
          <input
            type="search"
            className="min-w-0 flex-1 bg-transparent text-base text-slate-800 outline-none placeholder:text-slate-400"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher un produit"
          />
        </label>
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="supplier">
            Fournisseur
          </label>
          <select
            id="supplier"
            className="field h-11 min-w-0 flex-1 py-0"
            value={supplierId}
            onChange={(event) => setSupplierId(event.target.value)}
          >
            <option value="">Tous les fournisseurs</option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-pressed={onlyLow}
            onClick={() => setOnlyLow((value) => !value)}
            className={`min-h-[44px] shrink-0 rounded-full px-4 text-sm font-bold ring-[1.5px] ring-inset ring-brand-600 ${
              onlyLow ? "bg-brand-600 text-white" : "text-brand-600"
            }`}
          >
            À commander
          </button>
        </div>
      </div>

      {grouped.map(([id, items]) => {
        const supplier = suppliers.find((s) => s.id === id);
        return (
          <section key={id || "none"} className="space-y-2">
            <h2 className="section-title">
              <span>{supplier?.name ?? "Sans fournisseur"}</span>
              <span className="font-sans text-[13px] font-normal text-slate-500">{orderInfo(supplier)}</span>
            </h2>
            <ul className="space-y-2">
              {items.map((product) => (
                <ProductRow key={product.id} product={product} moveStock={moveStock} />
              ))}
            </ul>
          </section>
        );
      })}

      {filtered.length === 0 && (
        <p className="card text-sm text-slate-500">Aucun produit ne correspond à cette recherche.</p>
      )}
    </div>
  );
}
