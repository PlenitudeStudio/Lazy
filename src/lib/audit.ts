import {
  Availability,
  DayTemplate,
  Employee,
  LeaveRequest,
  Role,
  RoleNeed,
  ROLE_LABEL,
  Service,
  Shift,
  WEEKDAY_LABEL,
} from "./types";
import { isoWeekday, toMinutes, weekDays } from "./time";

/** Poste demandé dans les réglages mais absent du planning affiché. */
export type Gap = {
  key: string;
  /** « samedi 27/09 soir : wrap manquant (0/1) » */
  title: string;
  /** Pourquoi personne n'a pu être placé, salarié par salarié. */
  detail: string;
};

export type Audit = {
  /** Besoins non couverts : le plus grave, affiché en tête du planning. */
  gaps: Gap[];
  /** Binômes incomplets, conflits avec les congés et les indisponibilités. */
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
  const gaps: Gap[] = [];
  const byId = new Map(employees.map((e) => [e.id, e]));
  const hoursByEmployee = new Map<string, number>();

  for (const shift of shifts) {
    const minutes = toMinutes(shift.end_time) - toMinutes(shift.start_time);
    hoursByEmployee.set(shift.employee_id, (hoursByEmployee.get(shift.employee_id) ?? 0) + minutes / 60);
  }

  const onLeaveThatDay = (employeeId: string, day: string) =>
    leaves.some(
      (l) =>
        l.employee_id === employeeId &&
        l.status === "approved" &&
        day >= l.start_day &&
        day <= l.end_day,
    );

  /** Raison pour laquelle un salarié formé n'est pas sur ce service. */
  const reasonFor = (employee: Employee, day: string, service: Service) => {
    const weekday = isoWeekday(day);
    const mine = shifts.filter((s) => s.employee_id === employee.id && s.day === day);
    const here = mine.find((s) => s.service === service);
    if (here) return `déjà en ${ROLE_LABEL[here.role].toLowerCase()}`;
    if (onLeaveThatDay(employee.id, day)) return "en congés payés";
    const unavailable = availabilities.find(
      (a) => a.employee_id === employee.id && a.day === day && (a.service === null || a.service === service),
    );
    if (unavailable) return "s'est déclaré indisponible";
    if (employee.respect_fixed_rest && employee.fixed_rest_days.includes(weekday)) {
      return "repos habituel";
    }
    if (mine.length > 0) return `travaille sur l'autre service`;
    return "disponible : à placer à la main";
  };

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
        if (count >= required) continue;

        const skilled = employees.filter((e) => e.skills.includes(role));
        const detail =
          skilled.length === 0
            ? `Aucun salarié n'a la compétence « ${ROLE_LABEL[role]} ». Cochez-la dans Admin → Personnel.`
            : skilled
                .map((e) => `${e.first_name} (${reasonFor(e, day, service)})`)
                .join(" · ");
        gaps.push({
          key: `${day}-${service}-${role}`,
          title: `${label} ${service} : ${ROLE_LABEL[role].toLowerCase()} manquant (${count}/${required})`,
          detail,
        });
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
      } else {
        // quelqu'un de formé ouvre bien, mais un collègue arrive en même temps
        // sans la compétence : à former, ou à faire venir plus tard
        for (const member of openers) {
          const employee = byId.get(member.employee_id);
          if (!employee || employee.skills.includes("ouverture")) continue;
          issues.push(
            `${label} ${service} : ${employee.first_name} arrive à l'ouverture (${member.start_time}) sans la compétence ouverture.`,
          );
        }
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
        if (onLeaveThatDay(member.employee_id, day)) {
          issues.push(`${label} : ${employee.first_name} est en congés payés.`);
        }
        if (employee.respect_fixed_rest && employee.fixed_rest_days.includes(weekday)) {
          issues.push(`${label} : ${employee.first_name} est sur un jour de repos habituel.`);
        }
      }
    }
  }

  return { gaps, issues: Array.from(new Set(issues)), hoursByEmployee };
}
