"use client";

import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Modal } from "@/components/Modal";
import { ActionState } from "@/lib/form";
import { Product, Supplier } from "@/lib/types";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

const UNITS = ["kg", "g", "L", "cl", "pièce", "sachet", "boîte", "bouteille"];
const PACKS = ["colis", "pièce", "carton", "caisse", "sachet", "bac", "palette"];

export function ProductForm({
  product,
  suppliers,
  saveProduct,
  deleteProduct,
  setStock,
  label,
  buttonClassName,
}: {
  product?: Product;
  suppliers: Supplier[];
  saveProduct: Action;
  deleteProduct: Action;
  setStock: Action;
  label: React.ReactNode;
  buttonClassName?: string;
}) {
  return (
    <Modal
      title={product ? `Modifier ${product.name}` : "Nouveau produit"}
      label={label}
      buttonClassName={buttonClassName}
    >
      <ActionForm action={saveProduct} className="space-y-4">
        {product && <input type="hidden" name="id" value={product.id} />}

        <div>
          <label className="label">Nom du produit</label>
          <input name="name" className="field" defaultValue={product?.name ?? ""} required />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Fournisseur</label>
            <select name="supplier_id" className="field" defaultValue={product?.supplier_id ?? ""}>
              <option value="">Sans fournisseur</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Catégorie</label>
            <input
              name="category"
              className="field"
              defaultValue={product?.category ?? ""}
              placeholder="Viande, boisson…"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label">Unité de suivi</label>
            <input name="unit" className="field" list="units" defaultValue={product?.unit ?? "pièce"} />
            <datalist id="units">
              {UNITS.map((unit) => (
                <option key={unit} value={unit} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="label">Conditionnement livraison</label>
            <select name="pack_label" className="field" defaultValue={product?.pack_label ?? "colis"}>
              {(product && !PACKS.includes(product.pack_label)
                ? [product.pack_label, ...PACKS]
                : PACKS
              ).map((pack) => (
                <option key={pack} value={pack}>
                  {pack}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Contenu du conditionnement</label>
            <input
              name="pack_size"
              className="field"
              type="number"
              step="0.01"
              min="0.01"
              defaultValue={product?.pack_size ?? 1}
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label">Seuil entre 2 livraisons</label>
            <input
              name="min_quantity"
              className="field"
              type="number"
              step="0.1"
              min="0"
              defaultValue={product?.min_quantity ?? 0}
            />
          </div>
          {!product && (
            <div>
              <label className="label">Stock de départ</label>
              <input name="quantity" className="field" type="number" step="0.1" min="0" defaultValue={0} />
            </div>
          )}
          <div>
            <label className="label">Ordre d&apos;affichage</label>
            <input name="sort_order" className="field" type="number" defaultValue={product?.sort_order ?? 0} />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            name="is_active"
            defaultChecked={product?.is_active ?? true}
            className="h-4 w-4"
          />
          Produit suivi en stock
        </label>

        <SubmitButton className="btn-primary w-full">Enregistrer</SubmitButton>
      </ActionForm>

      {product && (
        <>
          <ActionForm action={setStock} className="mt-4 border-t border-slate-100 pt-4">
            <input type="hidden" name="product_id" value={product.id} />
            <label className="label">Inventaire : quantité réellement en stock</label>
            <div className="flex gap-2">
              <input
                name="quantity"
                className="field"
                type="number"
                step="0.1"
                min="0"
                defaultValue={product.quantity}
              />
              <SubmitButton className="btn-ghost">Recaler</SubmitButton>
            </div>
          </ActionForm>

          <ActionForm action={deleteProduct} className="mt-3 border-t border-slate-100 pt-3">
            <input type="hidden" name="id" value={product.id} />
            <SubmitButton
              className="btn-danger w-full"
              confirm={`Supprimer ${product.name} et son historique ?`}
            >
              Supprimer ce produit
            </SubmitButton>
          </ActionForm>
        </>
      )}
    </Modal>
  );
}
