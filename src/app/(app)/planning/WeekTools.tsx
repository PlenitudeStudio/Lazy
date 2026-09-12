"use client";

import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { ActionState } from "@/lib/form";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

export function WeekTools({
  weekStart,
  published,
  generateWeek,
  publishWeek,
  unpublishWeek,
  clearWeek,
}: {
  weekStart: string;
  published: boolean;
  generateWeek: Action;
  publishWeek: Action;
  unpublishWeek: Action;
  clearWeek: Action;
}) {
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <ActionForm action={generateWeek} className="flex items-center gap-2">
        <input type="hidden" name="week_start" value={weekStart} />
        <input type="hidden" name="keep_manual" value="1" />
        <SubmitButton className="btn-primary">Générer le planning</SubmitButton>
      </ActionForm>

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
