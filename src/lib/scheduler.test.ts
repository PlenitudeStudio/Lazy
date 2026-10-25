import { describe, expect, it } from "vitest";
import { generateSchedule } from "./scheduler";
import { DayTemplate, Employee, RoleNeed, Settings, Skill } from "./types";
import { durationHours, isoWeekday, toMinutes } from "./time";

const WEEK_START = "2026-09-14"; // un lundi

const SETTINGS: Settings = {
  id: 1,
  restaurant_name: "Test",
  min_rest_days_per_week: 2,
  max_consecutive_days: 6,
  prefer_consecutive_rest: true,
  enforce_rest_11h: false,
  allow_split_shifts: true,
  max_split_shifts_week: 6,
  min_shift_hours: 3,
  max_staff_per_service: 4,
  retention_days: 31,
};

const TEMPLATES: DayTemplate[] = [
  { weekday: 1, service: "midi", start_time: "10:00", end_time: "14:30", early_start: null, is_open: true },
  { weekday: 1, service: "soir", start_time: "17:45", end_time: "22:30", early_start: null, is_open: true },
  { weekday: 2, service: "midi", start_time: "10:00", end_time: "14:30", early_start: null, is_open: true },
  { weekday: 2, service: "soir", start_time: "17:45", end_time: "22:30", early_start: null, is_open: true },
  { weekday: 3, service: "midi", start_time: "10:00", end_time: "14:30", early_start: "09:30", is_open: true },
  { weekday: 3, service: "soir", start_time: "17:45", end_time: "22:30", early_start: null, is_open: true },
  { weekday: 4, service: "midi", start_time: "10:00", end_time: "14:30", early_start: null, is_open: true },
  { weekday: 4, service: "soir", start_time: "17:45", end_time: "22:30", early_start: null, is_open: true },
  { weekday: 5, service: "midi", start_time: "10:00", end_time: "14:30", early_start: null, is_open: true },
  { weekday: 5, service: "soir", start_time: "17:45", end_time: "23:30", early_start: null, is_open: true },
  { weekday: 6, service: "midi", start_time: "10:00", end_time: "15:00", early_start: null, is_open: true },
  { weekday: 6, service: "soir", start_time: "17:45", end_time: "23:30", early_start: null, is_open: true },
  { weekday: 7, service: "midi", start_time: "10:00", end_time: "14:30", early_start: null, is_open: true },
  { weekday: 7, service: "soir", start_time: "17:45", end_time: "22:30", early_start: null, is_open: true },
];

const NEEDS: RoleNeed[] = [
  ...[1, 2, 3, 4, 5].flatMap((d): RoleNeed[] => [
    { weekday: d, service: "midi", role: "salle", quantity: 1 },
    { weekday: d, service: "midi", role: "plancha", quantity: 1 },
    { weekday: d, service: "soir", role: "salle", quantity: 1 },
    { weekday: d, service: "soir", role: "plancha", quantity: 1 },
    { weekday: d, service: "soir", role: "wrap", quantity: 1 },
  ]),
  { weekday: 6, service: "midi", role: "salle", quantity: 1 },
  { weekday: 6, service: "midi", role: "plancha", quantity: 1 },
  { weekday: 6, service: "midi", role: "wrap", quantity: 1 },
  { weekday: 6, service: "soir", role: "salle", quantity: 1 },
  { weekday: 6, service: "soir", role: "plancha", quantity: 1 },
  { weekday: 6, service: "soir", role: "wrap", quantity: 1 },
  { weekday: 7, service: "midi", role: "salle", quantity: 1 },
  { weekday: 7, service: "midi", role: "plancha", quantity: 1 },
  { weekday: 7, service: "soir", role: "salle", quantity: 1 },
  { weekday: 7, service: "soir", role: "plancha", quantity: 1 },
];

function employee(
  id: string,
  first_name: string,
  contract_hours: number,
  skills: Skill[],
  overrides: Partial<Employee> = {},
): Employee {
  return {
    id,
    first_name,
    contract_hours,
    skills,
    fixed_rest_days: [],
    respect_fixed_rest: true,
    hours_balance: 0,
    is_active: true,
    sort_order: 0,
    ...overrides,
  };
}

const TEAM: Employee[] = [
  employee("1", "Alice", 39, ["salle", "wrap", "ouverture", "fermeture"]),
  employee("2", "Bilal", 35, ["plancha", "wrap", "ouverture", "fermeture"]),
  employee("3", "Chloe", 35, ["salle", "plancha", "ouverture", "fermeture"]),
  employee("4", "Driss", 35, ["plancha", "wrap", "fermeture"]),
  employee("5", "Elena", 25, ["salle", "wrap", "ouverture"]),
];

function run(overrides: Partial<Parameters<typeof generateSchedule>[0]> = {}) {
  return generateSchedule({
    weekStart: WEEK_START,
    employees: TEAM,
    templates: TEMPLATES,
    needs: NEEDS,
    settings: SETTINGS,
    availabilities: [],
    leaves: [],
    ...overrides,
  });
}

describe("generateSchedule", () => {
  it("pourvoit tous les postes demandés", () => {
    const result = run();
    for (const need of NEEDS) {
      const matching = result.shifts.filter(
        (s) => isoWeekday(s.day) === need.weekday && s.service === need.service && s.role === need.role,
      );
      expect(
        matching.length,
        `${need.weekday} ${need.service} ${need.role}`,
      ).toBeGreaterThanOrEqual(need.quantity);
    }
    expect(result.warnings.filter((w) => w.startsWith("Poste non pourvu"))).toHaveLength(0);
  });

  // L'équipe a les compétences pour couvrir le samedi soir (salle + plancha +
  // wrap) mais elles sont réparties : la génération laissait un poste vide.
  it("pourvoit le samedi soir avec une équipe aux compétences partielles", () => {
    const team: Employee[] = [
      employee("1", "Alice", 35, ["salle", "plancha", "ouverture", "fermeture"]),
      employee("2", "Bilal", 35, ["salle", "plancha", "wrap", "fermeture"]),
      employee("3", "Chloe", 35, ["plancha", "wrap", "ouverture", "fermeture"]),
      employee("4", "Driss", 35, ["salle", "plancha", "wrap", "ouverture", "fermeture"]),
      employee("5", "Elena", 39, ["wrap", "fermeture"]),
      employee("6", "Farid", 25, ["wrap", "ouverture"]),
    ];
    const result = run({ employees: team });
    expect(result.warnings.filter((w) => w.startsWith("Poste non pourvu"))).toHaveLength(0);

    const saturday = result.shifts.filter(
      (s) => isoWeekday(s.day) === 6 && s.service === "soir",
    );
    for (const role of ["salle", "plancha", "wrap"] as const) {
      expect(saturday.filter((s) => s.role === role).length, role).toBeGreaterThanOrEqual(1);
    }
  });

  // Une personne rappelée d'un repos de confort restait ensuite considérée en
  // repos : elle ne pouvait plus prendre le second service de la journée.
  it("laisse travailler les deux services à qui a été rappelé d'un repos", () => {
    const team: Employee[] = [
      employee("1", "Alice", 39, ["salle", "ouverture", "fermeture"]),
      employee("2", "Bilal", 39, ["plancha", "ouverture", "fermeture"]),
      employee("3", "Chloe", 25, ["salle", "plancha", "wrap"]),
      employee("4", "Driss", 25, ["wrap"]),
    ];
    const result = run({ employees: team });
    const gaps = result.warnings.filter((w) => w.startsWith("Poste non pourvu"));
    expect(gaps.join(" ")).not.toContain("samedi");
  });

  // Driss n'a pas la compétence ouverture : il ne doit pas commencer à l'heure
  // d'ouverture tant que quelqu'un de formé ouvre son poste.
  it("ne fait ouvrir que les personnes formées à l'ouverture", () => {
    const result = run();
    const byId = new Map(TEAM.map((e) => [e.id, e]));

    for (const shift of result.shifts) {
      if (!shift.is_opener) continue;
      const employee = byId.get(shift.employee_id)!;
      if (employee.skills.includes("ouverture")) continue;

      // seule exception : personne d'autre ne tient ce poste à l'ouverture
      const sameRole = result.shifts.filter(
        (s) =>
          s.day === shift.day &&
          s.service === shift.service &&
          s.role === shift.role &&
          s.is_opener,
      );
      const trained = sameRole.some((s) => byId.get(s.employee_id)!.skills.includes("ouverture"));
      expect(
        trained,
        `${employee.first_name} ouvre le ${shift.day} ${shift.service} (${shift.role}) sans la compétence`,
      ).toBe(false);
      expect(shift.role, "seul le binôme salle + plancha justifie l'exception").not.toBe("wrap");
    }
  });

  it("ne place jamais deux fois la même personne sur un même service", () => {
    const seen = new Set<string>();
    for (const shift of run().shifts) {
      const key = `${shift.employee_id}|${shift.day}|${shift.service}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });

  it("respecte les jours de repos fixes", () => {
    const team = TEAM.map((e) =>
      e.id === "1" ? { ...e, fixed_rest_days: [1, 2] } : e,
    );
    const shifts = run({ employees: team }).shifts;
    expect(shifts.filter((s) => s.employee_id === "1" && [1, 2].includes(isoWeekday(s.day)))).toHaveLength(0);
  });

  it("ne place personne hors de ses dates de contrat", () => {
    // Alice termine le mercredi 16, Elena commence le vendredi 18
    const team = TEAM.map((e) =>
      e.id === "1"
        ? { ...e, contract_end: "2026-09-16" }
        : e.id === "5"
          ? { ...e, contract_start: "2026-09-18" }
          : e,
    );
    const shifts = run({ employees: team }).shifts;
    expect(shifts.filter((s) => s.employee_id === "1" && s.day > "2026-09-16")).toHaveLength(0);
    expect(shifts.filter((s) => s.employee_id === "5" && s.day < "2026-09-18")).toHaveLength(0);
  });

  it("ignore un salarié dont le contrat est terminé avant la semaine", () => {
    const team = TEAM.map((e) => (e.id === "4" ? { ...e, contract_end: "2026-09-13" } : e));
    const result = run({ employees: team });
    expect(result.shifts.some((s) => s.employee_id === "4")).toBe(false);
    expect(result.totals.some((t) => t.employee_id === "4")).toBe(false);
  });

  it("ignore les repos fixes quand la case n'est pas cochée", () => {
    const team = TEAM.map((e) =>
      e.id === "1" ? { ...e, fixed_rest_days: [1, 2], respect_fixed_rest: false } : e,
    );
    const shifts = run({ employees: team }).shifts;
    expect(shifts.some((s) => s.employee_id === "1" && [1, 2].includes(isoWeekday(s.day)))).toBe(true);
  });

  it("respecte les indisponibilités et les congés validés", () => {
    const result = run({
      availabilities: [
        { id: "a1", employee_id: "2", day: "2026-09-16", service: null, reason: "RDV" },
        { id: "a2", employee_id: "3", day: "2026-09-18", service: "soir", reason: null },
      ],
      leaves: [
        {
          id: "l1",
          employee_id: "5",
          start_day: "2026-09-14",
          end_day: "2026-09-16",
          status: "approved",
          note: null,
        },
      ],
    });
    expect(result.shifts.some((s) => s.employee_id === "2" && s.day === "2026-09-16")).toBe(false);
    expect(
      result.shifts.some((s) => s.employee_id === "3" && s.day === "2026-09-18" && s.service === "soir"),
    ).toBe(false);
    expect(
      result.shifts.some((s) => s.employee_id === "5" && s.day <= "2026-09-16"),
    ).toBe(false);
  });

  it("ne bloque pas le planning sur une demande de congé en attente", () => {
    const pending = run({
      leaves: [
        {
          id: "l2",
          employee_id: "4",
          start_day: "2026-09-19",
          end_day: "2026-09-20",
          status: "pending",
          note: null,
        },
      ],
    });
    expect(pending.shifts).toEqual(run().shifts);
  });

  it("fait arriver quelqu'un à 9h30 le mercredi pour la livraison", () => {
    const wednesday = run().shifts.filter((s) => s.day === "2026-09-16" && s.service === "midi");
    expect(wednesday.some((s) => s.start_time === "09:30")).toBe(true);
  });

  it("laisse exactement deux personnes (salle + plancha) à la fermeture", () => {
    for (const shift of run().shifts) {
      // rien à vérifier ici, on regroupe plus bas
      expect(durationHours(shift.start_time, shift.end_time)).toBeGreaterThanOrEqual(3);
    }
    const groups = new Map<string, typeof result.shifts>();
    const result = run();
    for (const s of result.shifts) {
      const key = `${s.day}|${s.service}`;
      groups.set(key, [...(groups.get(key) ?? []), s]);
    }
    for (const [key, members] of groups) {
      if (members.length <= 2) continue;
      const end = Math.max(...members.map((m) => toMinutes(m.end_time)));
      const closers = members.filter((m) => toMinutes(m.end_time) === end);
      expect(closers.length, `${key} : ${closers.length} personnes à la fermeture`).toBeLessThanOrEqual(2);
      expect(closers.some((c) => c.role === "salle"), `${key} salle`).toBe(true);
      expect(closers.some((c) => c.role === "plancha"), `${key} plancha`).toBe(true);
    }
  });

  it("respecte le maximum de jours consécutifs et le minimum de repos", () => {
    const result = run();
    for (const total of result.totals) {
      expect(total.days_worked).toBeLessThanOrEqual(7 - SETTINGS.min_rest_days_per_week);
    }
  });

  it("approche les heures de contrat de chacun", () => {
    const result = run();
    for (const total of result.totals) {
      expect(
        Math.abs(total.delta_hours),
        `${total.first_name} : ${total.planned_hours}h pour ${total.contract_hours}h`,
      ).toBeLessThanOrEqual(8);
    }
  });

  it("conserve les cases modifiées manuellement", () => {
    const locked = {
      id: "s1",
      schedule_id: "sch",
      employee_id: "5",
      day: "2026-09-14",
      service: "midi" as const,
      role: "salle" as const,
      start_time: "11:00",
      end_time: "14:30",
      is_opener: false,
      is_closer: true,
      is_manual: true,
      note: null,
    };
    const result = run({ lockedShifts: [locked] });
    const kept = result.shifts.find(
      (s) => s.employee_id === "5" && s.day === "2026-09-14" && s.service === "midi",
    );
    expect(kept?.start_time).toBe("11:00");
    expect(kept?.is_manual).toBe(true);
    // le poste salle est déjà couvert : aucun second titulaire n'est ajouté
    const salle = result.shifts.filter(
      (s) =>
        s.day === "2026-09-14" &&
        s.service === "midi" &&
        s.role === "salle" &&
        s.note !== "Renfort",
    );
    expect(salle).toHaveLength(1);
  });

  it("interdit les coupures quand elles sont désactivées", () => {
    const result = run({ settings: { ...SETTINGS, allow_split_shifts: false } });
    for (const total of result.totals) {
      expect(total.split_days).toBe(0);
    }
  });

  it("respecte le repos de 11h quand l'option est activée", () => {
    const result = run({ settings: { ...SETTINGS, enforce_rest_11h: true } });
    const byEmployee = new Map<string, { day: string; start: number; end: number }[]>();
    for (const s of result.shifts) {
      const list = byEmployee.get(s.employee_id) ?? [];
      list.push({ day: s.day, start: toMinutes(s.start_time), end: toMinutes(s.end_time) });
      byEmployee.set(s.employee_id, list);
    }
    for (const [, list] of byEmployee) {
      const byDay = new Map<string, { start: number; end: number }>();
      for (const item of list) {
        const current = byDay.get(item.day);
        byDay.set(item.day, {
          start: Math.min(current?.start ?? item.start, item.start),
          end: Math.max(current?.end ?? item.end, item.end),
        });
      }
      const days = Array.from(byDay.keys()).sort();
      for (let i = 1; i < days.length; i++) {
        const previous = byDay.get(days[i - 1])!;
        const current = byDay.get(days[i])!;
        const diff = Math.round(
          (new Date(days[i]).getTime() - new Date(days[i - 1]).getTime()) / 86400000,
        );
        if (diff !== 1) continue;
        expect(24 * 60 - previous.end + current.start).toBeGreaterThanOrEqual(11 * 60);
      }
    }
  });
});
