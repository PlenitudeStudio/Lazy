import { Employee } from "./types";
import { addDays } from "./time";

type ContractDates = Pick<Employee, "contract_start" | "contract_end">;

/** Le salarié est sous contrat ce jour-là (dates non renseignées = sans limite). */
export function inContract(employee: ContractDates, day: string): boolean {
  if (employee.contract_start && day < employee.contract_start) return false;
  if (employee.contract_end && day > employee.contract_end) return false;
  return true;
}

/** Nombre de jours de la semaine couverts par le contrat (0 à 7). */
export function contractDaysInWeek(employee: ContractDates, weekStart: string): number {
  let count = 0;
  for (let i = 0; i < 7; i++) if (inContract(employee, addDays(weekStart, i))) count++;
  return count;
}

/** Le salarié apparaît sur le planning de cette semaine. */
export function inContractDuringWeek(employee: ContractDates, weekStart: string): boolean {
  return contractDaysInWeek(employee, weekStart) > 0;
}

/**
 * Heures de contrat dues sur la semaine : au prorata des jours couverts quand
 * le contrat commence ou se termine en cours de semaine (arrondi au quart d'heure).
 */
export function weekContractHours(
  employee: ContractDates & Pick<Employee, "contract_hours">,
  weekStart: string,
): number {
  const days = contractDaysInWeek(employee, weekStart);
  if (days === 7) return employee.contract_hours;
  return Math.round(((employee.contract_hours * days) / 7) * 4) / 4;
}

/**
 * La fiche, ramenée à la semaine : heures de contrat proratisées. Sert au
 * générateur et au calcul de l'écart.
 */
export function forWeek<T extends ContractDates & Pick<Employee, "contract_hours">>(
  employee: T,
  weekStart: string,
): T {
  return { ...employee, contract_hours: weekContractHours(employee, weekStart) };
}

/**
 * Le compte est utilisable aujourd'hui : actif et contrat non terminé. Un
 * salarié dont le contrat n'a pas commencé peut déjà se connecter (pour
 * déclarer ses disponibilités).
 */
export function canAccess(
  employee: ContractDates & Pick<Employee, "is_active">,
  today: string,
): boolean {
  return employee.is_active && !(employee.contract_end && today > employee.contract_end);
}
