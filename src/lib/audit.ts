import { Availability, DayTemplate, Employee, LeaveRequest, Role, RoleNeed, Service, Shift, WEEKDAY_LABEL } from "./types";
import { isoWeekday, toMinutes, weekDays } from "./time";

export type Audit = {
  /** Postes manquants, binômes incomplets, conflits avec les indisponibilités. */
  issues: string[];
  hoursByEmployee: Map<string, number>;
};

/**
 * Vérifie un planning existant (y compris après modification manuelle) :
 * postes pourvus, binôme salle + plancha à l'ouverture et à la fermeture,
 * respect des congés et des indisponibilités.
 */
export function auditPlanning(params: {
  weekStart: string;
  shifts: Shift[];
  employees: Employee[];
  templates: DayTemplate[];
  needs: RoleNeed[];
  availabilities: Availability[];
  leaves: LeaveRequest[];
}): Audit {
  const { weekStart, shifts, employees, templates, needs, availabilities, leaves } = params;
  const issues: string[] = [];
  const byId = new Map(employees.map((e) => [e.id, e]));
  const hoursByEmployee = new Map<string, number>();

  for (const shift of shifts) {
    const minutes = toMinutes(shift.end_time) - toMinutes(shift.start_time);
    hoursByEmployee.set(shift.employee_id, (hoursByEmployee.get(shift.employee_id) ?? 0) + minutes / 60);
  }

  for (const day of weekDays(weekStart)) {
    const weekday = isoWeekday(day);
    const label = `${WEEKDAY_LABEL[weekday].toLowerCase()} ${day.slice(8, 10)}/${day.slice(5, 7)}`;

    for (const service of ["midi", "soir"] as Service[]) {
      const template = templates.find((t) => t.weekday === weekday && t.service === service);
      if (!template || !template.is_open) continue;
      const members = shifts.filter((s) => s.day === day && s.service === service);

      for (const role of ["salle", "plancha", "wrap"] as Role[]) {
        const required = needs.find(
          (n) => n.weekday === weekday && n.service === service && n.role === role,
        )?.quantity;
        if (!required) continue;
        const count = members.filter((m) => m.role === role).length;
        if (count < required) {
          issues.push(`${label} ${service} : ${role} manquant (${count}/${required}).`);
        }
      }

      if (members.length === 0) continue;
      const open = toMinutes(template.start_time);
      const close = toMinutes(template.end_time);
      const openers = members.filter((m) => toMinutes(m.start_time) <= open);
      const closers = members.filter((m) => toMinutes(m.end_time) >= close);

      if (!openers.some((m) => m.role === "salle") || !openers.some((m) => m.role === "plancha")) {
        issues.push(`${label} ${service} : pas de binôme salle + plancha à l'ouverture.`);
      }
      if (!closers.some((m) => m.role === "salle") || !closers.some((m) => m.role === "plancha")) {
        issues.push(`${label} ${service} : pas de binôme salle + plancha à la fermeture.`);
      }
      if (!openers.some((m) => byId.get(m.employee_id)?.skills.includes("ouverture"))) {
        issues.push(`${label} ${service} : personne n'est formé à l'ouverture.`);
      }
      if (!closers.some((m) => byId.get(m.employee_id)?.skills.includes("fermeture"))) {
        issues.push(`${label} ${service} : personne n'est formé à la fermeture.`);
      }

      for (const member of members) {
        const employee = byId.get(member.employee_id);
        if (!employee) continue;
        if (!employee.skills.includes(member.role)) {
          issues.push(`${label} ${service} : ${employee.first_name} n'a pas la compétence ${member.role}.`);
        }
        const unavailable = availabilities.some(
          (a) =>
            a.employee_id === member.employee_id &&
            a.day === day &&
            (a.service === null || a.service === service),
        );
        if (unavailable) {
          issues.push(`${label} ${service} : ${employee.first_name} s'est déclaré indisponible.`);
        }
        const onLeave = leaves.some(
          (l) =>
            l.employee_id === member.employee_id &&
            l.status === "approved" &&
            day >= l.start_day &&
            day <= l.end_day,
        );
        if (onLeave) issues.push(`${label} : ${employee.first_name} est en congés payés.`);
        if (employee.respect_fixed_rest && employee.fixed_rest_days.includes(weekday)) {
          issues.push(`${label} : ${employee.first_name} est sur un jour de repos habituel.`);
        }
      }
    }
  }

  return { issues: Array.from(new Set(issues)), hoursByEmployee };
}
