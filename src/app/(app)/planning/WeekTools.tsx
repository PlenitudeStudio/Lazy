"use client";

import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { ActionState } from "@/lib/form";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

export function WeekTools({
  weekStart,
  published,
  sourceWeeks,
  generateWeek,
  duplicateWeek,
  publishWeek,
  unpublishWeek,
  clearWeek,
}: {
  weekStart: string;
  published: boolean;
  sourceWeeks: { value: string; label: string }[];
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

      {sourceWeeks.length > 0 && (
        <ActionForm action={duplicateWeek} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="week_start" value={weekStart} />
          <select name="source_week" className="field w-auto py-2 text-sm" defaultValue={sourceWeeks[0].value}>
            {sourceWeeks.map((week) => (
              <option key={week.value} value={week.value}>
                {week.label}
              </option>
            ))}
          </select>
          <SubmitButton
            className="btn-ghost"
            confirm="Recopier cette semaine ? Les horaires actuellement affichés seront remplacés."
          >
            Dupliquer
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
