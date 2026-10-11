import { toMinutes } from "./time";
import { Employee, Shift, WeekBalance } from "./types";

const round = (value: number) => Math.round(value * 100) / 100;

/** Heures planifiées pour un salarié sur une semaine. */
export function workedHours(shifts: Shift[], employeeId: string): number {
  const minutes = shifts
    .filter((s) => s.employee_id === employeeId)
    .reduce((sum, s) => sum + (toMinutes(s.end_time) - toMinutes(s.start_time)), 0);
  return round(minutes / 60);
}

/** Écart de la semaine : heures faites − heures de contrat. */
export function weekDelta(
  shifts: Shift[],
  employee: Employee,
): { worked: number; delta: number } {
  const worked = workedHours(shifts, employee.id);
  return { worked, delta: round(worked - employee.contract_hours) };
}

/**
 * Compteur cumulé à la fin d'une semaine : le compteur de départ du salarié,
 * plus tous les écarts mémorisés jusqu'à cette semaine incluse. Les semaines
 * suivantes repartent donc toujours du compteur de la précédente.
 */
export function balanceAt(
  employee: Employee,
  balances: WeekBalance[],
  weekStart: string,
): number {
  const recorded = balances
    .filter((b) => b.employee_id === employee.id && b.week_start <= weekStart)
    .reduce((sum, b) => sum + Number(b.delta_hours), 0);
  return round(employee.hours_balance + recorded);
}

/** Compteur à ce jour, toutes semaines mémorisées confondues. */
export function currentBalance(employee: Employee, balances: WeekBalance[]): number {
  const recorded = balances
    .filter((b) => b.employee_id === employee.id)
    .reduce((sum, b) => sum + Number(b.delta_hours), 0);
  return round(employee.hours_balance + recorded);
}

/** Semaines déjà comptées dans le compteur d'un salarié. */
export function countedWeeks(balances: WeekBalance[], employeeId: string): number {
  return balances.filter((b) => b.employee_id === employeeId).length;
}
