import { listProductCategories, listProducts, listSuppliers } from "@/lib/queries";
import { auditCategories } from "@/lib/categories";
import { isLow } from "@/lib/orders";
import {
  addCategory,
  deleteCategory,
  importCategories,
  mergeCategories,
  renameCategory,
} from "@/actions/categories";
import { CategoryManager } from "./CategoryManager";
import { deleteProduct, saveProduct } from "@/actions/admin";
import { setStock } from "@/actions/stock";
import { ProductForm } from "./ProductForm";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  const [products, suppliers, categories] = await Promise.all([
    listProducts(),
    listSuppliers(),
    listProductCategories(),
  ]);
  const names = new Map(suppliers.map((s) => [s.id, s.name]));
  const audit = auditCategories(products, categories);
  const categoryNames = audit.usage.map((item) => item.name);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Produits</h1>
          <p className="text-sm text-slate-500">
            Base des produits suivis, avec seuil de réapprovisionnement et conditionnement.
          </p>
        </div>
        <ProductForm
          categories={categoryNames}
          suppliers={suppliers.filter((s) => s.is_active)}
          saveProduct={saveProduct}
          deleteProduct={deleteProduct}
          setStock={setStock}
          label="+ Ajouter un produit"
          buttonClassName="btn-primary"
        />
      </div>

      <CategoryManager
        categories={categories}
        audit={audit}
        addCategory={addCategory}
        renameCategory={renameCategory}
        deleteCategory={deleteCategory}
        mergeCategories={mergeCategories}
        importCategories={importCategories}
      />

      <div className="card">
        <div className="table-wrap">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="py-2">Produit</th>
                <th className="py-2">Fournisseur</th>
                <th className="py-2 text-right">Stock</th>
                <th className="py-2 text-right">Seuil</th>
                <th className="py-2 text-right">Conditionnement</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id} className="border-b border-slate-100">
                  <td className="py-2">
                    <span className="font-medium">{product.name}</span>
                    {!product.is_active && (
                      <span className="ml-2 chip bg-slate-200 text-slate-600">inactif</span>
                    )}
                    {product.category && (
                      <div className="text-xs text-slate-500">{product.category}</div>
                    )}
                  </td>
                  <td className="py-2 text-slate-500">
                    {product.supplier_id ? names.get(product.supplier_id) ?? "—" : "—"}
                  </td>
                  <td
                    className={`py-2 text-right tabular-nums ${
                      isLow(product) ? "font-semibold text-red-600" : ""
                    }`}
                  >
                    {product.quantity} {product.unit}
                  </td>
                  <td className="py-2 text-right tabular-nums text-slate-500">
                    {product.min_quantity} {product.unit}
                  </td>
                  <td className="py-2 text-right text-slate-500">
                    {product.pack_size > 1 ? `${product.pack_label} de ${product.pack_size}` : "—"}
                  </td>
                  <td className="py-2 text-right">
                    <ProductForm
                      product={product}
                      categories={categoryNames}
                      suppliers={suppliers.filter((s) => s.is_active)}
                      saveProduct={saveProduct}
                      deleteProduct={deleteProduct}
                      setStock={setStock}
                      label="Modifier"
                      buttonClassName="btn-ghost btn-sm"
                    />
                  </td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-4 text-center text-slate-500">
                    Aucun produit enregistré.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
