import Link from "next/link";
import { getSession } from "@/lib/auth";
import { listMovements, listProducts, listSuppliers } from "@/lib/queries";
import { isLow } from "@/lib/orders";
import { moveStock } from "@/actions/stock";
import { StockList } from "./StockList";

export const dynamic = "force-dynamic";

const KIND_LABEL: Record<string, string> = {
  reception: "Réception",
  sortie: "Sortie",
  inventaire: "Inventaire",
  correction: "Correction",
};

export default async function StockPage() {
  const session = await getSession();
  const [products, suppliers, movements] = await Promise.all([
    listProducts(),
    listSuppliers(),
    listMovements(25),
  ]);
  const active = products.filter((p) => p.is_active);
  const low = active.filter((p) => isLow(p)).length;
  const names = new Map(products.map((p) => [p.id, p.name]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-4xl">Stock</h1>
          <p className="tagline mt-1 text-[17px]">
            {low > 0 ? (
              <Link href="/commandes" className="underline-offset-4 hover:underline">
                {low} produit{low > 1 ? "s" : ""} à commander
              </Link>
            ) : (
              "Tout est au-dessus du seuil"
            )}
          </p>
          <p className="text-sm text-slate-500">{active.length} produits suivis</p>
        </div>
        {session?.role === "admin" && (
          <Link href="/admin/produits" className="btn-ghost btn-sm">
            Gérer les produits
          </Link>
        )}
      </div>

      <StockList
        products={active}
        suppliers={suppliers.filter((s) => s.is_active)}
        moveStock={moveStock}
      />

      <section className="card">
        <h2 className="mb-2 text-xl font-bold">Derniers mouvements</h2>
        <ul className="divide-y divide-slate-100 text-sm">
          {movements.map((movement) => (
            <li key={movement.id} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <span className="font-medium">{names.get(movement.product_id) ?? "Produit supprimé"}</span>
                <span className="ml-2 text-slate-500">
                  {KIND_LABEL[movement.kind]} · {movement.author ?? "—"}
                </span>
                {movement.note && (
                  <span className="block text-xs text-slate-400">{movement.note}</span>
                )}
              </div>
              <div className="text-right">
                <div
                  className={`font-semibold tabular-nums ${
                    movement.delta < 0 ? "text-red-600" : "text-emerald-600"
                  }`}
                >
                  {movement.delta > 0 ? "+" : ""}
                  {movement.delta}
                </div>
                <div className="text-xs text-slate-400">
                  {new Date(movement.created_at).toLocaleString("fr-FR", {
                    day: "2-digit",
                    month: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              </div>
            </li>
          ))}
          {movements.length === 0 && <li className="py-2 text-slate-500">Aucun mouvement.</li>}
        </ul>
      </section>
    </div>
  );
}
