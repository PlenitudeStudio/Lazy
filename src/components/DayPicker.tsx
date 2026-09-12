import { WEEKDAY_LABEL } from "@/lib/types";

/** Cases à cocher pour les 7 jours de la semaine (1 = lundi). */
export function DayPicker({
  name,
  selected,
  legend,
}: {
  name: string;
  selected: number[];
  legend: string;
}) {
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7].map((day) => (
          <label
            key={day}
            className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-700"
          >
            <input
              type="checkbox"
              name={name}
              value={day}
              defaultChecked={selected.includes(day)}
              className="h-3.5 w-3.5"
            />
            {WEEKDAY_LABEL[day].slice(0, 3)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
