import { listProducts, listSuppliers } from "@/lib/queries";
import { deleteSupplier, saveSupplier } from "@/actions/admin";
import { WEEKDAY_LABEL } from "@/lib/types";
import { SupplierForm } from "./SupplierForm";

export const dynamic = "force-dynamic";

function days(list: number[]): string {
  return list.length > 0 ? list.map((d) => WEEKDAY_LABEL[d].slice(0, 3)).join(", ") : "—";
}

export default async function SuppliersPage() {
  const [suppliers, products] = await Promise.all([listSuppliers(), listProducts()]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Fournisseurs</h1>
          <p className="text-sm text-slate-500">
            Les jours de commande déclenchent la liste des produits à commander.
          </p>
        </div>
        <SupplierForm
          saveSupplier={saveSupplier}
          deleteSupplier={deleteSupplier}
          label="+ Ajouter un fournisseur"
          buttonClassName="btn-primary"
        />
      </div>

      <div className="card">
        <ul className="divide-y divide-slate-100">
          {suppliers.map((supplier) => (
            <li key={supplier.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{supplier.name}</span>
                  {!supplier.is_active && (
                    <span className="chip bg-slate-200 text-slate-600">inactif</span>
                  )}
                </div>
                <div className="text-xs text-slate-500">
                  Commande : {days(supplier.order_days)} · Livraison : {days(supplier.delivery_days)} ·{" "}
                  {products.filter((p) => p.supplier_id === supplier.id).length} produits
                </div>
              </div>
              <SupplierForm
                supplier={supplier}
                saveSupplier={saveSupplier}
                deleteSupplier={deleteSupplier}
                label="Modifier"
                buttonClassName="btn-ghost btn-sm"
              />
            </li>
          ))}
          {suppliers.length === 0 && (
            <li className="py-3 text-sm text-slate-500">
              Aucun fournisseur. Créez-en un puis rattachez-lui vos produits.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
