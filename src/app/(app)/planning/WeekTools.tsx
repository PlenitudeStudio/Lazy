"use client";

import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { ActionState } from "@/lib/form";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

export function WeekTools({
  weekStart,
  published,
  hasShifts,
  nextWeekLabel,
  generateWeek,
  duplicateWeek,
  publishWeek,
  unpublishWeek,
  clearWeek,
}: {
  weekStart: string;
  published: boolean;
  /** Rien à recopier tant que la semaine affichée est vide. */
  hasShifts: boolean;
  nextWeekLabel: string;
  generateWeek: Action;
  duplicateWeek: Action;
  publishWeek: Action;
  unpublishWeek: Action;
  clearWeek: Action;
}) {
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <ActionForm action={generateWeek} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="week_start" value={weekStart} />
        <SubmitButton className="btn-primary">Générer le planning</SubmitButton>
        {/* décoché par défaut : une génération repart d'une feuille blanche,
            sinon le marqueur ✎ restait d'une semaine à l'autre */}
        <label className="flex items-center gap-2 text-xs text-slate-600">
          <input type="checkbox" name="keep_manual" value="1" className="h-4 w-4" />
          Garder les cases modifiées à la main (✎)
        </label>
      </ActionForm>

      {hasShifts && (
        <ActionForm action={duplicateWeek} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="week_start" value={weekStart} />
          <SubmitButton
            className="btn-ghost"
            confirm={`Recopier cette semaine sur celle du ${nextWeekLabel} ? Les horaires déjà enregistrés sur cette semaine-là seront remplacés.`}
          >
            Dupliquer sur la semaine suivante
          </SubmitButton>
        </ActionForm>
      )}

      <ActionForm action={published ? unpublishWeek : publishWeek}>
        <input type="hidden" name="week_start" value={weekStart} />
        <SubmitButton className="btn-ghost">
          {published ? "Repasser en brouillon" : "Publier"}
        </SubmitButton>
      </ActionForm>

      <ActionForm action={clearWeek}>
        <input type="hidden" name="week_start" value={weekStart} />
        <SubmitButton className="btn-danger" confirm="Effacer toute la semaine ?">
          Effacer
        </SubmitButton>
      </ActionForm>

      <button type="button" className="btn-ghost" onClick={() => window.print()}>
        Imprimer / PDF
      </button>
    </div>
  );
}
