import Link from "next/link";
import { headers } from "next/headers";
import { getSession } from "@/lib/auth";
import {
  getSchedule,
  getSettings,
  getTemplates,
  listAvailabilities,
  listEmployees,
  listLeaves,
  listShiftsForWeek,
} from "@/lib/queries";
import { workedHours } from "@/lib/hours";
import { inContract, inContractDuringWeek, weekContractHours } from "@/lib/contract";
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
import { DayTab, PlanningViews } from "./PlanningViews";

export const dynamic = "force-dynamic";

const ROLE_STYLE: Record<string, string> = {
  salle: "bg-brand-100 text-brand-800",
  plancha: "bg-slate-800 text-slate-100",
  wrap: "bg-[#E3DDB0] text-[#4A4A16]",
};

const SERVICE_LABEL: Record<Service, string> = { midi: "Midi", soir: "Soir" };

/** « Semaine du 19 au 25 octobre » */
function weekLabel(weekStart: string): string {
  const format = (day: string, options: Intl.DateTimeFormatOptions) =>
    new Date(`${day}T12:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC", ...options });
  const end = addDays(weekStart, 6);
  const sameMonth = weekStart.slice(0, 7) === end.slice(0, 7);
  const start = format(weekStart, sameMonth ? { day: "numeric" } : { day: "numeric", month: "long" });
  return `Semaine du ${start} au ${format(end, { day: "numeric", month: "long" })}`;
}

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

  // tout part en même temps : un seul aller-retour vers la base
  const [settings, allEmployees, templates, schedule, leaves, availabilities, weekShifts] =
    await Promise.all([
      getSettings(),
      listEmployees(true),
      getTemplates(),
      getSchedule(weekStart),
      listLeaves(),
      listAvailabilities(weekStart, addDays(weekStart, 6)),
      listShiftsForWeek(weekStart),
    ]);
  const allShifts = schedule
    ? weekShifts.filter((shift) => shift.schedule_id === schedule.id)
    : [];
  // seuls les salariés sous contrat pendant la semaine affichée
  const employees = allEmployees.filter((employee) => inContractDuringWeek(employee, weekStart));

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
    const contract = employees.find((e) => e.id === employeeId);
    if (contract && !inContract(contract, day)) {
      return { label: "Hors contrat", className: "text-slate-400" };
    }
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

  // vue « Jour » sur téléphone : qui travaille, service par service
  const dayTabs: DayTab[] = days.map((day) => {
    const hours = defaults(day);
    const services = (["midi", "soir"] as Service[])
      .map((service) => {
        const rows = shifts
          .filter((shift) => shift.day === day && shift.service === service)
          .sort((a, b) => a.start_time.localeCompare(b.start_time))
          .map((shift) => ({
            id: shift.id,
            name: employees.find((e) => e.id === shift.employee_id)?.first_name ?? "—",
            role: ROLE_LABEL[shift.role],
            roleClass: ROLE_STYLE[shift.role] ?? "bg-slate-200 text-slate-700",
            time: `${shift.start_time}–${shift.end_time}`,
            note: shift.note,
          }));
        const range = hours[service];
        return {
          label: SERVICE_LABEL[service],
          hours: range ? `${range.start} – ${range.end}` : "",
          rows,
          open: Boolean(range) || rows.length > 0,
        };
      })
      .filter((service) => service.open)
      .map(({ open: _open, ...service }) => service);
    return {
      day,
      short: WEEKDAY_LABEL[isoWeekday(day)].slice(0, 3),
      number: String(Number(day.slice(8))),
      services,
    };
  });

  const me = session?.role === "employee" ? employees.find((e) => e.id === session.id) : undefined;
  const myHours = me
    ? (() => {
        const planned = workedHours(shifts, me.id);
        return {
          planned: formatHours(planned),
          contract: formatHours(weekContractHours(me, weekStart)),
          delta: formatDelta(planned - weekContractHours(me, weekStart)),
        };
      })()
    : null;

  return (
    <div className="space-y-4">
      <div className="no-print flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-4xl">Planning</h1>
          <p className="tagline mt-1 text-[17px]">{weekLabel(weekStart)}</p>
          {isAdmin && (
            <span
              className={`chip mt-1.5 ${
                published ? "bg-slate-800 text-slate-100" : "bg-slate-200 text-slate-700"
              }`}
            >
              {published ? "publié" : "brouillon"}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Link
            aria-label="Semaine précédente"
            className="flex h-11 w-11 items-center justify-center rounded-full text-brand-600 ring-[1.5px] ring-inset ring-brand-600 hover:bg-brand-50"
            href={`/planning?semaine=${addDays(weekStart, -7)}`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </Link>
          <Link
            className="flex h-11 items-center rounded-full px-3 text-sm font-bold text-brand-600 ring-[1.5px] ring-inset ring-brand-600 hover:bg-brand-50"
            href={`/planning?semaine=${todayISO()}`}
          >
            Auj.
          </Link>
          <Link
            aria-label="Semaine suivante"
            className="flex h-11 w-11 items-center justify-center rounded-full text-brand-600 ring-[1.5px] ring-inset ring-brand-600 hover:bg-brand-50"
            href={`/planning?semaine=${addDays(weekStart, 7)}`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 6l6 6-6 6" />
            </svg>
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

      {visible && (
        <PlanningViews
          tabs={dayTabs}
          initialDay={days.includes(todayISO()) ? todayISO() : days[0]}
          dayView={!isAdmin}
          myHours={myHours}
          week={
        <div className="card print-compact print-fit">
          {/* le planning s'imprime sur une seule feuille A4 en paysage */}
          <style>{"@media print { @page { size: A4 landscape; margin: 8mm; } }"}</style>
          <div className="hidden print:mb-3 print:block">
            <h2 className="text-lg font-bold">
              {settings.restaurant_name} — semaine du{" "}
              {formatDayShortFr(weekStart)}
            </h2>
          </div>
          {/* pas de marge intérieure : la colonne des prénoms reste collée au bord */}
          <div className="table-scroll -mx-4 overflow-x-auto sm:mx-0">
            <table className="w-full min-w-[860px] border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 w-[13%] bg-slate-50 px-3 shadow-[1px_0_0_#E2D3A8] py-2 text-left font-semibold">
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
                  <th className="w-[7%] rounded-tr-lg bg-slate-50 px-3 py-2 text-center font-semibold">
                    +/−
                  </th>
                </tr>
              </thead>
              <tbody>
                {employees.map((employee) => {
                  const planned = workedHours(shifts, employee.id);
                  // contrat commencé ou terminé en cours de semaine : heures au prorata
                  const contractHours = weekContractHours(employee, weekStart);
                  const delta = planned - contractHours;
                  return (
                    <tr key={employee.id} className="align-top">
                      <th className="sticky left-0 z-10 border-t border-slate-100 bg-slate-50 px-3 shadow-[1px_0_0_#E2D3A8] py-2 text-left">
                        <div className="font-semibold">
                          {employee.first_name}
                        </div>
                        <div className="text-xs font-normal text-slate-500">
                          {formatHours(contractHours)} · fait{" "}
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
            main » est cochée · +/− = heures planifiées cette semaine − heures
            du contrat.
          </p>
        </div>
          }
        />
      )}

      <p className="no-print text-xs text-slate-400">
        Les plannings sont conservés {settings.retention_days} jours puis
        supprimés automatiquement.
      </p>
    </div>
  );
}
