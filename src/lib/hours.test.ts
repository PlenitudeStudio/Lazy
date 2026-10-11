import { describe, expect, it } from "vitest";
import { balanceAt, countedWeeks, currentBalance, weekDelta, workedHours } from "./hours";
import { Employee, Shift, WeekBalance } from "./types";

function employee(overrides: Partial<Employee> = {}): Employee {
  return {
    id: "e1",
    first_name: "Alice",
    contract_hours: 35,
    skills: [],
    fixed_rest_days: [],
    respect_fixed_rest: true,
    hours_balance: 0,
    is_active: true,
    sort_order: 0,
    ...overrides,
  };
}

function shift(start: string, end: string, employeeId = "e1"): Shift {
  return {
    id: Math.random().toString(36).slice(2),
    schedule_id: "s1",
    employee_id: employeeId,
    day: "2026-01-05",
    service: "midi",
    role: "salle",
    start_time: start,
    end_time: end,
    is_opener: false,
    is_closer: false,
    is_manual: false,
    note: null,
  };
}

function balance(week: string, delta: number, employeeId = "e1"): WeekBalance {
  return {
    id: `${employeeId}-${week}`,
    employee_id: employeeId,
    week_start: week,
    worked_hours: 35 + delta,
    contract_hours: 35,
    delta_hours: delta,
    updated_at: "2026-01-05T00:00:00Z",
  };
}

describe("heures de la semaine", () => {
  it("additionne les horaires d'un salarié", () => {
    const shifts = [shift("10:00", "14:30"), shift("17:45", "22:30"), shift("10:00", "14:00", "e2")];
    expect(workedHours(shifts, "e1")).toBe(9.25);
    expect(workedHours(shifts, "e2")).toBe(4);
    expect(workedHours(shifts, "inconnu")).toBe(0);
  });

  it("calcule l'écart au contrat", () => {
    const shifts = [shift("10:00", "14:30"), shift("17:45", "22:30")];
    expect(weekDelta(shifts, employee({ contract_hours: 9 }))).toEqual({ worked: 9.25, delta: 0.25 });
    expect(weekDelta([], employee({ contract_hours: 35 }))).toEqual({ worked: 0, delta: -35 });
  });
});

describe("compteur cumulé", () => {
  const weeks = [balance("2026-01-05", 2), balance("2026-01-12", -1.5), balance("2026-01-19", 0.5)];

  it("additionne les semaines jusqu'à celle affichée", () => {
    const alice = employee();
    expect(balanceAt(alice, weeks, "2026-01-05")).toBe(2);
    expect(balanceAt(alice, weeks, "2026-01-12")).toBe(0.5);
    expect(balanceAt(alice, weeks, "2026-01-19")).toBe(1);
  });

  it("repart du compteur de départ saisi dans la fiche", () => {
    expect(balanceAt(employee({ hours_balance: 10 }), weeks, "2026-01-12")).toBe(10.5);
  });

  it("ignore les semaines postérieures à celle affichée", () => {
    expect(balanceAt(employee(), weeks, "2025-12-29")).toBe(0);
  });

  it("ne mélange pas les salariés", () => {
    const mixed = [...weeks, balance("2026-01-05", 100, "e2")];
    expect(currentBalance(employee(), mixed)).toBe(1);
    expect(currentBalance(employee({ id: "e2" }), mixed)).toBe(100);
    expect(countedWeeks(mixed, "e1")).toBe(3);
    expect(countedWeeks(mixed, "e2")).toBe(1);
  });

  it("accepte les écarts renvoyés en texte par la base", () => {
    const fromDb = [{ ...balance("2026-01-05", 0), delta_hours: "2.5" as unknown as number }];
    expect(currentBalance(employee(), fromDb)).toBe(2.5);
  });
});
