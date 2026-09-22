"use client";

import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { DayPicker } from "@/components/DayPicker";
import { Modal } from "@/components/Modal";
import { ActionState } from "@/lib/form";
import { Supplier } from "@/lib/types";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

export function SupplierForm({
  supplier,
  saveSupplier,
  deleteSupplier,
  label,
  buttonClassName,
}: {
  supplier?: Supplier;
  saveSupplier: Action;
  deleteSupplier: Action;
  label: React.ReactNode;
  buttonClassName?: string;
}) {
  return (
    <Modal
      title={supplier ? `Modifier ${supplier.name}` : "Nouveau fournisseur"}
      label={label}
      buttonClassName={buttonClassName}
    >
      <ActionForm action={saveSupplier} className="space-y-4" closeOnSuccess>
        {supplier && <input type="hidden" name="id" value={supplier.id} />}
        <div>
          <label className="label">Nom</label>
          <input name="name" className="field" defaultValue={supplier?.name ?? ""} required />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label">Contact</label>
            <input name="contact_name" className="field" defaultValue={supplier?.contact_name ?? ""} />
          </div>
          <div>
            <label className="label">Email</label>
            <input name="email" type="email" className="field" defaultValue={supplier?.email ?? ""} />
          </div>
          <div>
            <label className="label">Téléphone</label>
            <input name="phone" className="field" defaultValue={supplier?.phone ?? ""} />
          </div>
        </div>

        <DayPicker
          name="order_days"
          selected={supplier?.order_days ?? []}
          legend="Jours où l'on passe commande"
        />
        <DayPicker
          name="delivery_days"
          selected={supplier?.delivery_days ?? []}
          legend="Jours de livraison"
        />

        <div>
          <label className="label">Note</label>
          <input name="note" className="field" defaultValue={supplier?.note ?? ""} />
        </div>

        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            name="is_active"
            defaultChecked={supplier?.is_active ?? true}
            className="h-4 w-4"
          />
          Fournisseur actif
        </label>

        <SubmitButton className="btn-primary w-full">Enregistrer</SubmitButton>
      </ActionForm>

      {supplier && (
        <ActionForm action={deleteSupplier} className="mt-3 border-t border-slate-100 pt-3" closeOnSuccess>
          <input type="hidden" name="id" value={supplier.id} />
          <SubmitButton className="btn-danger w-full" confirm={`Supprimer ${supplier.name} ?`}>
            Supprimer ce fournisseur
          </SubmitButton>
        </ActionForm>
      )}
    </Modal>
  );
}
