"use client";

import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Modal } from "@/components/Modal";
import { ActionState } from "@/lib/form";
import { ProcedureDomain } from "@/lib/procedures";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

export function ProcedureEditor({
  domain,
  section,
  title,
  content,
  custom,
  saveProcedure,
  deleteProcedureSection,
}: {
  domain: ProcedureDomain;
  section: string;
  title: string;
  content: string;
  custom: boolean;
  saveProcedure: Action;
  deleteProcedureSection: Action;
}) {
  return (
    <Modal title={title} label={content ? "Modifier" : "Rédiger"} buttonClassName="btn-ghost btn-sm">
      <ActionForm action={saveProcedure} className="space-y-3" closeOnSuccess>
        <input type="hidden" name="domain" value={domain} />
        <input type="hidden" name="section" value={section} />
        {custom && <input type="hidden" name="title" value={title} />}

        <div>
          <label className="label" htmlFor={`content-${section}`}>
            Marche à suivre
          </label>
          <textarea
            id={`content-${section}`}
            name="content"
            className="field min-h-64"
            rows={12}
            defaultValue={content}
            placeholder={"Une ligne par étape :\n- Allumer la plancha\n- Sortir les bacs du frigo\n- Vérifier les DLC"}
          />
          <p className="mt-1 text-xs text-slate-500">
            Le texte s&apos;affiche tel quel à l&apos;équipe, retours à la ligne compris.
          </p>
        </div>

        <SubmitButton className="btn-primary w-full">Enregistrer</SubmitButton>
      </ActionForm>

      {custom && (
        <ActionForm action={deleteProcedureSection} className="mt-3 border-t border-slate-100 pt-3" closeOnSuccess>
          <input type="hidden" name="domain" value={domain} />
          <input type="hidden" name="section" value={section} />
          <SubmitButton className="btn-danger w-full" confirm={`Supprimer la section « ${title} » ?`}>
            Supprimer cette section
          </SubmitButton>
        </ActionForm>
      )}
    </Modal>
  );
}

export function AddSectionForm({
  domain,
  addProcedureSection,
}: {
  domain: ProcedureDomain;
  addProcedureSection: Action;
}) {
  return (
    <ActionForm action={addProcedureSection} className="card flex flex-wrap items-end gap-2">
      <input type="hidden" name="domain" value={domain} />
      <div className="min-w-[12rem] flex-1">
        <label className="label" htmlFor={`new-section-${domain}`}>
          Ajouter une section
        </label>
        <input
          id={`new-section-${domain}`}
          name="title"
          className="field"
          placeholder="Réception livraison, nettoyage hebdomadaire…"
        />
      </div>
      <SubmitButton className="btn-ghost">Ajouter</SubmitButton>
    </ActionForm>
  );
}
