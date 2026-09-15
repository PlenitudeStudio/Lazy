import { listMovements, listProducts } from "@/lib/queries";
import { saveInventory } from "@/actions/stock";
import { InventoryForm } from "./InventoryForm";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const [products, movements] = await Promise.all([listProducts(), listMovements(40)]);
  const active = products.filter((product) => product.is_active);
  const categories = Array.from(
    new Set(active.map((product) => product.category).filter((name): name is string => Boolean(name))),
  ).sort((a, b) => a.localeCompare(b, "fr"));
  const names = new Map(products.map((product) => [product.id, product]));
  const last = movements.filter((movement) => movement.kind === "inventaire").slice(0, 10);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Inventaire</h1>
        <p className="text-sm text-slate-500">
          Saisissez la quantité réellement comptée. À la validation, le stock est remplacé par
          ces quantités et chaque écart est enregistré.
        </p>
      </div>

      <InventoryForm products={active} categories={categories} saveInventory={saveInventory} />

      {last.length > 0 && (
        <section className="card">
          <h2 className="mb-2 font-semibold">Derniers écarts d&apos;inventaire</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {last.map((movement) => {
              const product = names.get(movement.product_id);
              return (
                <li key={movement.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    {product?.name ?? "Produit supprimé"}
                    <span className="ml-2 text-xs text-slate-500">{movement.author ?? "—"}</span>
                  </span>
                  <span className="text-right">
                    <span
                      className={`font-semibold tabular-nums ${
                        movement.delta < 0 ? "text-red-600" : "text-emerald-600"
                      }`}
                    >
                      {movement.delta > 0 ? "+" : ""}
                      {movement.delta} {product?.unit ?? ""}
                    </span>
                    <span className="block text-xs text-slate-400">
                      {new Date(movement.created_at).toLocaleString("fr-FR", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
