"use client";

import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Modal } from "@/components/Modal";
import { CategoryAudit, ProductCategory } from "@/lib/categories";
import { ActionState } from "@/lib/form";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

export function CategoryManager({
  categories,
  audit,
  addCategory,
  renameCategory,
  deleteCategory,
  mergeCategories,
  importCategories,
}: {
  categories: ProductCategory[];
  audit: CategoryAudit;
  addCategory: Action;
  renameCategory: Action;
  deleteCategory: Action;
  mergeCategories: Action;
  importCategories: Action;
}) {
  const countOf = (name: string) => audit.usage.find((item) => item.name === name)?.count ?? 0;

  return (
    <section className="card space-y-4">
      <div>
        <h2 className="font-semibold">Catégories de produits</h2>
        <p className="text-sm text-slate-500">
          Ces catégories sont proposées dans la liste déroulante des fiches produits.
        </p>
      </div>

      {audit.duplicates.length > 0 && (
        <div className="space-y-3 rounded-xl border-l-4 border-amber-400 bg-amber-50/60 p-3">
          <p className="text-sm font-semibold text-amber-900">
            {audit.duplicates.length} doublon(s) d&apos;écriture détecté(s)
          </p>
          {audit.duplicates.map((group) => (
            <ActionForm key={group.canonical} action={mergeCategories} className="space-y-2">
              <p className="text-sm text-slate-700">
                {group.variants.map((variant) => (
                  <span key={variant.name} className="mr-1 chip bg-white text-slate-700">
                    {variant.name} ({variant.count})
                  </span>
                ))}
                <span className="text-slate-500">désignent la même catégorie.</span>
              </p>
              {group.variants.map((variant) => (
                <input key={variant.name} type="hidden" name="source" value={variant.name} />
              ))}
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-sm text-slate-600" htmlFor={`target-${group.canonical}`}>
                  Conserver
                </label>
                <select
                  id={`target-${group.canonical}`}
                  name="target"
                  className="field w-auto py-1.5 text-sm"
                  defaultValue={group.canonical}
                >
                  {group.variants.map((variant) => (
                    <option key={variant.name} value={variant.name}>
                      {variant.name}
                    </option>
                  ))}
                </select>
                <SubmitButton className="btn-primary btn-sm">Regrouper</SubmitButton>
              </div>
            </ActionForm>
          ))}
        </div>
      )}

      {audit.missing.length > 0 && (
        <ActionForm
          action={importCategories}
          className="rounded-xl border-l-4 border-brand-400 bg-brand-50/60 p-3"
        >
          <p className="text-sm text-slate-700">
            {audit.missing.length} catégorie(s) écrite(s) sur vos fiches produits ne figurent pas
            dans la liste :{" "}
            {audit.missing.map((name) => (
              <span key={name} className="mr-1 chip bg-white text-slate-700">
                {name}
              </span>
            ))}
          </p>
          {audit.missing.map((name) => (
            <input key={name} type="hidden" name="name" value={name} />
          ))}
          <SubmitButton className="btn-primary btn-sm mt-2">Les ajouter à la liste</SubmitButton>
        </ActionForm>
      )}

      <ul className="flex flex-wrap gap-2">
        {categories.map((category) => (
          <li key={category.id}>
            <Modal
              title={`Catégorie « ${category.name} »`}
              label={
                <span>
                  {category.name}
                  <span className="ml-1 text-slate-400">({countOf(category.name)})</span>
                </span>
              }
              buttonClassName="chip bg-slate-100 text-slate-700 hover:bg-slate-200"
            >
              <ActionForm action={renameCategory} className="space-y-3">
                <input type="hidden" name="id" value={category.id} />
                <input type="hidden" name="previous" value={category.name} />
                <div>
                  <label className="label">Nom</label>
                  <input name="name" className="field" defaultValue={category.name} required />
                </div>
                <p className="text-xs text-slate-500">
                  Renommer met à jour les {countOf(category.name)} fiche(s) produit concernée(s).
                </p>
                <SubmitButton className="btn-primary w-full">Enregistrer</SubmitButton>
              </ActionForm>

              <ActionForm action={deleteCategory} className="mt-3 border-t border-slate-100 pt-3">
                <input type="hidden" name="id" value={category.id} />
                <input type="hidden" name="name" value={category.name} />
                <SubmitButton
                  className="btn-danger w-full"
                  confirm={`Supprimer « ${category.name} » ? Les ${countOf(category.name)} produit(s) concerné(s) se retrouveront sans catégorie.`}
                >
                  Supprimer la catégorie
                </SubmitButton>
              </ActionForm>
            </Modal>
          </li>
        ))}
        {categories.length === 0 && (
          <li className="text-sm text-slate-500">Aucune catégorie enregistrée pour l&apos;instant.</li>
        )}
      </ul>

      <ActionForm action={addCategory} className="flex flex-wrap items-end gap-2">
        <div className="min-w-[12rem] flex-1">
          <label className="label" htmlFor="new-category">
            Ajouter une catégorie
          </label>
          <input
            id="new-category"
            name="name"
            className="field"
            placeholder="Boissons, viandes, épicerie…"
          />
        </div>
        <SubmitButton className="btn-ghost">Ajouter</SubmitButton>
      </ActionForm>
    </section>
  );
}
