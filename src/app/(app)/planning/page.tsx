import Link from "next/link";
import { headers } from "next/headers";
import { getSession } from "@/lib/auth";
import {
  getNeeds,
  getSchedule,
  getSettings,
  getTemplates,
  listAvailabilities,
  listEmployees,
  listLeaves,
  listShifts,
  listWeekBalances,
} from "@/lib/queries";
import { auditPlanning } from "@/lib/audit";
import { balanceAt } from "@/lib/hours";
import {
  addDays,
  formatDayShortFr,
  formatDelta,
  formatHours,
  isoWeekday,
  todayISO,
  weekDays,
  safeDay,
  weekStartOf,
} from "@/lib/time";
import { ROLE_LABEL, Service, Shift, WEEKDAY_LABEL } from "@/lib/types";
import {
  clearWeek,
  duplicateWeek,
  generateWeek,
  publishWeek,
  saveCell,
  unpublishWeek,
} from "@/actions/planning";
import { CellEditor } from "./CellEditor";
import { NotifyTeam } from "./NotifyTeam";
import { WeekTools } from "./WeekTools";

export const dynamic = "force-dynamic";

const ROLE_STYLE: Record<string, string> = {
  salle: "bg-sky-100 text-sky-800",
  plancha: "bg-amber-100 text-amber-800",
  wrap: "bg-emerald-100 text-emerald-800",
};

export default async function PlanningPage({
  searchParams,
}: {
  searchParams: Promise<{ semaine?: string }>;
}) {
  const session = await getSession();
  const isAdmin = session?.role === "admin";
  const params = await searchParams;
  const weekStart = weekStartOf(safeDay(params.semaine));
  const days = weekDays(weekStart);

  const [settings, employees, templates, needs, schedule, leaves] =
    await Promise.all([
      getSettings(),
      listEmployees(true),
      getTemplates(),
      getNeeds(),
      getSchedule(weekStart),
      listLeaves(),
    ]);
  const availabilities = await listAvailabilities(
    weekStart,
    addDays(weekStart, 6),
  );
  const allShifts = schedule ? await listShifts(schedule.id) : [];
  // compteur cumulé : tous les écarts mémorisés jusqu'à cette semaine incluse
  const balances = await listWeekBalances(weekStart);

  // côté salarié, une semaine non publiée n'est pas consultable
  const published = schedule?.status === "published";
  const visible = isAdmin || published;
  const shifts = visible ? allShifts : [];

  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "https";
  const shareMessage = host
    ? `Bonjour à tous,\nLe planning de la semaine du ${formatDayShortFr(weekStart)} au ${formatDayShortFr(
        addDays(weekStart, 6),
      )} est en ligne :\n${protocol}://${host}/planning?semaine=${weekStart}\nBonne semaine !`
    : "";

  const audit = auditPlanning({
    weekStart,
    shifts,
    employees,
    templates,
    needs,
    availabilities,
    leaves,
  });

  const defaults = (day: string) => {
    const weekday = isoWeekday(day);
    const result: Record<Service, { start: string; end: string } | null> = {
      midi: null,
      soir: null,
    };
    for (const service of ["midi", "soir"] as Service[]) {
      const template = templates.find(
        (t) => t.weekday === weekday && t.service === service,
      );
      if (template && template.is_open) {
        result[service] = {
          start: template.start_time,
          end: template.end_time,
        };
      }
    }
    return result;
  };

  const cellState = (employeeId: string, day: string) => {
    const onLeave = leaves.some(
      (l) =>
        l.employee_id === employeeId &&
        l.status === "approved" &&
        day >= l.start_day &&
        day <= l.end_day,
    );
    if (onLeave) return { label: "CP", className: "text-violet-600" };
    const unavailable = availabilities.filter(
      (a) => a.employee_id === employeeId && a.day === day,
    );
    if (unavailable.some((a) => a.service === null))
      return { label: "Indispo", className: "text-red-500" };
    if (unavailable.length > 0) {
      return {
        label: `Indispo ${unavailable[0].service}`,
        className: "text-red-500",
      };
    }
    const employee = employees.find((e) => e.id === employeeId);
    if (
      employee?.respect_fixed_rest &&
      employee.fixed_rest_days.includes(isoWeekday(day))
    ) {
      return { label: "Repos", className: "text-slate-400" };
    }
    return { label: "—", className: "text-slate-300" };
  };

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Planning</h1>
          <p className="text-sm text-slate-500">
            Semaine du {formatDayShortFr(weekStart)} au{" "}
            {formatDayShortFr(addDays(weekStart, 6))}
            {schedule?.status === "published" ? (
              <span className="ml-2 chip bg-emerald-100 text-emerald-700">
                publié
              </span>
            ) : (
              <span className="ml-2 chip bg-slate-100 text-slate-600">
                brouillon
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            className="btn-ghost btn-sm"
            href={`/planning?semaine=${addDays(weekStart, -7)}`}
          >
            ← Semaine
          </Link>
          <Link
            className="btn-ghost btn-sm"
            href={`/planning?semaine=${todayISO()}`}
          >
            Aujourd&apos;hui
          </Link>
          <Link
            className="btn-ghost btn-sm"
            href={`/planning?semaine=${addDays(weekStart, 7)}`}
          >
            Semaine →
          </Link>
        </div>
      </div>

      {isAdmin && (
        <WeekTools
          weekStart={weekStart}
          published={published}
          hasShifts={shifts.length > 0}
          nextWeekLabel={formatDayShortFr(addDays(weekStart, 7))}
          generateWeek={generateWeek}
          duplicateWeek={duplicateWeek}
          publishWeek={publishWeek}
          unpublishWeek={unpublishWeek}
          clearWeek={clearWeek}
        />
      )}

      {!visible && (
        <div className="card border-l-4 border-amber-400 text-sm">
          <p className="font-semibold">Planning en cours de préparation</p>
          <p className="text-slate-600">
            Cette semaine n&apos;a pas encore été publiée par la direction. Elle
            s&apos;affichera ici dès qu&apos;elle sera validée.
          </p>
        </div>
      )}

      {isAdmin && published && shareMessage && (
        <NotifyTeam message={shareMessage} />
      )}

      {isAdmin && visible && audit.gaps.length > 0 && (
        <div className="no-print card border-l-4 border-red-500">
          <h2 className="mb-1 font-semibold text-red-700">
            Besoins non couverts ({audit.gaps.length})
          </h2>
          <p className="mb-2 text-xs text-slate-500">
            Ces postes sont demandés dans Admin → Horaires &amp; besoins mais
            personne n&apos;a pu être placé.
          </p>
          <ul className="space-y-2 text-sm">
            {audit.gaps.slice(0, 12).map((gap) => (
              <li key={gap.key}>
                <span className="font-semibold">{gap.title}</span>
                <span className="block text-xs text-slate-600">{gap.detail}</span>
              </li>
            ))}
          </ul>
          {audit.gaps.length > 12 && (
            <p className="mt-2 text-xs text-slate-500">
              … et {audit.gaps.length - 12} autre(s).
            </p>
          )}
        </div>
      )}

      {visible && (
        <div className="card print-compact">
          <div className="hidden print:mb-3 print:block">
            <h2 className="text-lg font-bold">
              {settings.restaurant_name} — semaine du{" "}
              {formatDayShortFr(weekStart)}
            </h2>
          </div>
          <div className="table-wrap">
            <table className="w-full min-w-[860px] border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 rounded-tl-lg bg-slate-50 px-3 py-2 text-left font-semibold">
                    Salarié
                  </th>
                  {days.map((day) => (
                    <th
                      key={day}
                      className="bg-slate-50 px-2 py-2 text-center font-semibold"
                    >
                      <div>{WEEKDAY_LABEL[isoWeekday(day)]}</div>
                      <div className="text-xs font-normal text-slate-500">
                        {formatDayShortFr(day)}
                      </div>
                    </th>
                  ))}
                  <th className="rounded-tr-lg bg-slate-50 px-3 py-2 text-center font-semibold">
                    Écart
                  </th>
                </tr>
              </thead>
              <tbody>
                {employees.map((employee) => {
                  const planned = audit.hoursByEmployee.get(employee.id) ?? 0;
                  const delta = planned - employee.contract_hours;
                  // compteur acquis (semaines publiées) et compteur prévisionnel,
                  // mis à jour à chaque saisie tant que la semaine est en brouillon
                  const recorded = balanceAt(employee, balances, weekStart);
                  const projected = Math.round((recorded + delta) * 100) / 100;
                  return (
                    <tr key={employee.id} className="align-top">
                      <th className="sticky left-0 z-10 border-t border-slate-100 bg-white px-3 py-2 text-left">
                        <div className="font-semibold">
                          {employee.first_name}
                        </div>
                        <div className="text-xs font-normal text-slate-500">
                          {formatHours(employee.contract_hours)} · fait{" "}
                          {formatHours(planned)}
                        </div>
                      </th>
                      {days.map((day) => {
                        const cellShifts = shifts
                          .filter(
                            (s) =>
                              s.employee_id === employee.id && s.day === day,
                          )
                          .sort((a, b) =>
                            a.start_time.localeCompare(b.start_time),
                          );
                        const state = cellState(employee.id, day);
                        const content =
                          cellShifts.length > 0 ? (
                            <div className="space-y-1">
                              {cellShifts.map((shift: Shift) => (
                                <div key={shift.id} className="leading-tight">
                                  <div className="font-semibold tabular-nums">
                                    {shift.start_time}–{shift.end_time}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1">
                                    <span
                                      className={`chip ${ROLE_STYLE[shift.role]}`}
                                    >
                                      {ROLE_LABEL[shift.role]}
                                    </span>
                                    {shift.note && (
                                      <span className="text-[10px] text-slate-500">
                                        {shift.note}
                                      </span>
                                    )}
                                    {shift.is_manual && (
                                      <span className="text-[10px] text-brand-600">
                                        ✎
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className={`text-xs ${state.className}`}>
                              {state.label}
                            </span>
                          );

                        return (
                          <td
                            key={day}
                            className="border-t border-slate-100 px-1.5 py-1.5 text-center text-xs"
                          >
                            {isAdmin ? (
                              <CellEditor
                                weekStart={weekStart}
                                employeeId={employee.id}
                                employeeName={employee.first_name}
                                day={day}
                                dayLabel={`${WEEKDAY_LABEL[isoWeekday(day)]} ${formatDayShortFr(day)}`}
                                shifts={cellShifts}
                                defaults={defaults(day)}
                                saveCell={saveCell}
                              >
                                {content}
                              </CellEditor>
                            ) : (
                              content
                            )}
                          </td>
                        );
                      })}
                      <td className="border-t border-slate-100 px-3 py-2 text-center">
                        <div
                          className={`font-bold tabular-nums ${
                            delta > 0.01
                              ? "text-red-600"
                              : delta < -0.01
                                ? "text-amber-600"
                                : "text-emerald-600"
                          }`}
                        >
                          {formatDelta(delta)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          cumul {formatDelta(recorded)}
                        </div>
                        {!published && (
                          <div className="text-[11px] font-semibold text-brand-600">
                            prévu {formatDelta(projected)}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {employees.length === 0 && (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-3 py-6 text-center text-sm text-slate-500"
                    >
                      Aucun salarié. Ajoutez votre équipe dans Admin →
                      Personnel.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            ✎ case saisie à la main : elle n&apos;est conservée lors d&apos;une
            nouvelle génération que si la case « Garder les cases modifiées à la
            main » est cochée · Écart = heures planifiées − contrat · cumul =
            compteur acquis, à la fin des semaines déjà publiées · prévu = ce
            qu&apos;il deviendra une fois cette semaine publiée, recalculé à
            chaque saisie.
          </p>
        </div>
      )}

      {isAdmin && audit.issues.length > 0 && (
        <div className="no-print card border-l-4 border-amber-400">
          <h2 className="mb-2 font-semibold">
            Points de vigilance ({audit.issues.length})
          </h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
            {audit.issues.slice(0, 20).map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      )}

      <p className="no-print text-xs text-slate-400">
        Les plannings sont conservés {settings.retention_days} jours puis
        supprimés automatiquement.
      </p>
    </div>
  );
}
