import Link from "next/link";
import { listProducts, listSuppliers } from "@/lib/queries";
import { buildOrderList, orderToText } from "@/lib/orders";
import { formatDayFr, isoWeekday, safeDay } from "@/lib/time";
import { WEEKDAY_LABEL } from "@/lib/types";
import { PrintButton } from "@/components/PrintButton";
import { CopyButton } from "./CopyButton";

export const dynamic = "force-dynamic";

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ jour?: string; jourcmd?: string }>;
}) {
  const params = await searchParams;
  const day = safeDay(params.jour);
  const onlyOrderDay = params.jourcmd === "1";

  const [products, suppliers] = await Promise.all([listProducts(), listSuppliers()]);
  const orders = buildOrderList(products, suppliers, day, onlyOrderDay);
  const fullText = orders.map((order) => orderToText(order, day)).join("\n\n");

  return (
    <div className="space-y-4">
      <nav className="no-print flex flex-wrap gap-2">
        <Link href="/stock" className="btn-ghost btn-sm">
          Suivi quotidien
        </Link>
        <Link href="/stock/inventaire" className="btn-ghost btn-sm">
          Inventaire
        </Link>
        <Link href="/commandes" className="btn-ghost btn-sm">
          Commandes
        </Link>
      </nav>

      <div className="no-print">
        <h1 className="text-2xl font-bold">Commandes à passer</h1>
        <p className="text-sm text-slate-500">
          Tous les produits dont le stock est égal ou inférieur au seuil, regroupés par
          fournisseur. Quantités calculées pour revenir au seuil, arrondies au conditionnement
          d&apos;achat (au moins un conditionnement).
        </p>
      </div>

      <form className="card no-print flex flex-wrap items-end gap-3" method="get">
        <div>
          <label className="label" htmlFor="jour">
            Jour de commande
          </label>
          <input id="jour" type="date" name="jour" className="field" defaultValue={day} />
        </div>
        <label className="flex items-center gap-2 pb-2.5 text-sm font-medium">
          <input
            type="checkbox"
            name="jourcmd"
            value="1"
            defaultChecked={onlyOrderDay}
            className="h-4 w-4"
          />
          Seulement les fournisseurs qui prennent commande ce jour-là
        </label>
        <button className="btn-primary" type="submit">
          Actualiser
        </button>
        {orders.length > 0 && (
          <>
            <CopyButton text={fullText} label="Tout copier" />
            <PrintButton />
          </>
        )}
      </form>

      <p className="hidden text-sm print:block">
        Commandes du {WEEKDAY_LABEL[isoWeekday(day)].toLowerCase()} {formatDayFr(day, true)}
      </p>

      {orders.length === 0 && (
        <div className="card text-sm text-slate-500">
          {onlyOrderDay
            ? "Rien à commander chez les fournisseurs qui prennent commande ce jour-là. Décochez le filtre pour voir tous les manques."
            : "Aucun produit n'est au niveau de son seuil : rien à commander."}
        </div>
      )}

      {orders.map((order) => (
        <section key={order.supplier.id} className="card">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex flex-wrap items-center gap-2 text-lg font-bold">
                {order.supplier.name}
                {order.isOrderDay && (
                  <span className="chip bg-emerald-100 text-xs font-medium text-emerald-700">
                    jour de commande
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500">
                {order.supplier.contact_name && `${order.supplier.contact_name} · `}
                {order.supplier.phone && `${order.supplier.phone} · `}
                {order.supplier.email}
                {order.nextDelivery && ` · livraison prévue le ${formatDayFr(order.nextDelivery, true)}`}
              </p>
            </div>
            <CopyButton text={orderToText(order, day)} />
          </div>

          <div className="table-wrap">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2">Produit</th>
                  <th className="py-2 text-right">Stock</th>
                  <th className="py-2 text-right">Seuil</th>
                  <th className="py-2 text-right">À commander</th>
                </tr>
              </thead>
              <tbody>
                {order.lines.map((line) => (
                  <tr key={line.product.id} className="border-b border-slate-100">
                    <td className="py-2 font-medium">{line.product.name}</td>
                    <td className="py-2 text-right tabular-nums text-slate-500">
                      {line.quantity} {line.product.unit}
                    </td>
                    <td className="py-2 text-right tabular-nums text-slate-500">
                      {line.product.min_quantity} {line.product.unit}
                    </td>
                    <td className="py-2 text-right font-semibold tabular-nums">
                      {line.toOrder} {line.product.unit}
                      {line.product.pack_size > 1 && (
                        <span className="ml-1 text-xs font-normal text-slate-500">
                          ({line.packs} {line.product.pack_label}
                          {line.packs > 1 ? "s" : ""})
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
