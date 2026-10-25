"use client";

import { useState } from "react";

export type DayRow = {
  id: string;
  name: string;
  role: string;
  roleClass: string;
  time: string;
  note: string | null;
};

export type DayService = { label: string; hours: string; rows: DayRow[] };

export type DayTab = { day: string; short: string; number: string; services: DayService[] };

/**
 * Côté personnel : une vue « Jour » (qui travaille midi et soir) et une vue
 * « Semaine » (le tableau complet), au choix. Le gérant n'a que le tableau.
 */
export function PlanningViews({
  tabs,
  initialDay,
  dayView,
  myHours,
  week,
}: {
  tabs: DayTab[];
  initialDay: string;
  /** Vue « Jour » proposée (personnel) ; sinon le tableau seul (gérant). */
  dayView: boolean;
  myHours: { planned: string; contract: string; delta: string } | null;
  week: React.ReactNode;
}) {
  const [view, setView] = useState<"day" | "week">("day");
  const [selected, setSelected] = useState(initialDay);
  const current = tabs.find((tab) => tab.day === selected) ?? tabs[0];

  if (!dayView) return <>{week}</>;

  return (
    <div className="space-y-4">
      <div
        role="group"
        aria-label="Affichage du planning"
        className="no-print flex rounded-full p-1 ring-[1.5px] ring-inset ring-brand-600 sm:max-w-xs"
      >
        {(["day", "week"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={view === value}
            onClick={() => setView(value)}
            className={`h-10 flex-1 rounded-full text-sm font-bold ${
              view === value ? "bg-brand-600 text-white" : "text-brand-600"
            }`}
          >
            {value === "day" ? "Jour" : "Semaine"}
          </button>
        ))}
      </div>

      <div className={`space-y-4 print:hidden sm:max-w-xl ${view === "day" ? "" : "hidden"}`}>
        <div className="grid grid-cols-7 gap-1.5">
          {tabs.map((tab) => {
            const on = tab.day === current.day;
            return (
              <button
                key={tab.day}
                type="button"
                aria-pressed={on}
                onClick={() => setSelected(tab.day)}
                className={`flex h-[62px] flex-col items-center justify-center gap-0.5 rounded-b-[14px] rounded-t-[22px] ${
                  on ? "bg-brand-600 text-white" : "bg-slate-50 text-slate-800 ring-1 ring-inset ring-slate-200"
                }`}
              >
                <span className={`text-xs font-medium ${on ? "" : "text-slate-500"}`}>{tab.short}</span>
                <span className="font-display text-[19px] font-bold">{tab.number}</span>
              </button>
            );
          })}
        </div>

        {current.services.map((service) => (
          <section key={service.label} className="space-y-2">
            <h2 className="section-title">
              <span>{service.label}</span>
              <span className="font-sans text-[13px] font-normal text-slate-500">{service.hours}</span>
            </h2>
            {service.rows.length === 0 ? (
              <p className="text-sm text-slate-500">Personne de prévu.</p>
            ) : (
              <ul className="space-y-2">
                {service.rows.map((row) => (
                  <li
                    key={row.id}
                    className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3 py-2.5 ring-1 ring-inset ring-slate-200"
                  >
                    <span className="min-w-0 flex-1 truncate font-bold">
                      {row.name}
                      {row.note && <span className="block truncate text-xs font-normal text-slate-500">{row.note}</span>}
                    </span>
                    <span className={`chip ${row.roleClass}`}>{row.role}</span>
                    <span className="w-[92px] text-right text-sm tabular-nums">{row.time}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
        {current.services.length === 0 && <p className="card text-sm text-slate-500">Fermé ce jour-là.</p>}

        {myHours && (
          <div className="flex items-center gap-3.5 rounded-[20px] bg-brand-600 px-4 py-3.5 text-white">
            <div className="flex-1">
              <p className="font-display text-[15px] italic">Mes heures cette semaine</p>
              <p className="text-[13px] opacity-90">
                {myHours.planned} prévues · contrat {myHours.contract}
              </p>
            </div>
            <span className="font-display text-3xl font-black">{myHours.delta}</span>
          </div>
        )}
      </div>

      <div className={`print:block ${view === "week" ? "" : "hidden"}`}>{week}</div>
    </div>
  );
}
