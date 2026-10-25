import {
  Availability,
  DayTemplate,
  Employee,
  LeaveRequest,
  Role,
  RoleNeed,
  Service,
  Settings,
  Shift,
  WEEKDAY_LABEL,
} from "./types";
import { addDays, isoWeekday, roundQuarter, toHHMM, toMinutes, weekDays } from "./time";
import { forWeek, inContract, inContractDuringWeek } from "./contract";

export type PlannedShift = {
  employee_id: string;
  day: string;
  service: Service;
  role: Role;
  start_time: string;
  end_time: string;
  is_opener: boolean;
  is_closer: boolean;
  is_manual: boolean;
  note: string | null;
};

export type EmployeeTotal = {
  employee_id: string;
  first_name: string;
  contract_hours: number;
  planned_hours: number;
  delta_hours: number;
  days_worked: number;
  split_days: number;
};

export type ScheduleResult = {
  shifts: PlannedShift[];
  totals: EmployeeTotal[];
  warnings: string[];
};

export type GenerateInput = {
  weekStart: string;
  employees: Employee[];
  templates: DayTemplate[];
  needs: RoleNeed[];
  settings: Settings;
  availabilities: Availability[];
  leaves: LeaveRequest[];
  /** Cases déjà modifiées à la main : conservées telles quelles. */
  lockedShifts?: Shift[];
};

type Slot = {
  day: string;
  weekday: number;
  service: Service;
  role: Role;
  start: number;
  end: number;
};

type Assignment = {
  employee_id: string;
  day: string;
  weekday: number;
  service: Service;
  role: Role;
  start: number;
  end: number;
  core: boolean;
  manual: boolean;
  note: string | null;
};

type Context = {
  input: GenerateInput;
  settings: Settings;
  employees: Employee[];
  days: string[];
  /** Horaires officiels du service (hors arrivée anticipée). */
  serviceTimes: Map<string, { start: number; end: number }>;
  /** Jours de repos décidés en amont, par salarié. */
  restDays: Map<string, Set<string>>;
  /** Repos de confort (au-delà du minimum légal) : levés si un poste reste vacant. */
  optionalRest: Map<string, Set<string>>;
};

/**
 * La personne est finalement appelée ce jour-là : le repos de confort est levé
 * pour de bon. Sans retirer le jour des deux listes, elle restait considérée en
 * repos pour tous les postes suivants alors qu'elle travaillait déjà.
 */
function releaseRest(ctx: Context, employeeId: string, day: string) {
  if (!ctx.optionalRest.get(employeeId)?.has(day)) return;
  ctx.optionalRest.get(employeeId)!.delete(day);
  ctx.restDays.get(employeeId)?.delete(day);
}

/** Décalage entre deux départs successifs, en minutes. */
const STAGGER_MINUTES = 30;
/** Poids de la compétence « ouverture » sur le poste qui ouvre le service. */
const OPENING_BONUS = 60;
/** Durée moyenne d'une journée avec coupure, utilisée pour estimer les jours à travailler. */
const SPLIT_DAY_HOURS = 9;
const SINGLE_DAY_HOURS = 5;

/** Génère un planning hebdomadaire complet. */
export function generateSchedule(input: GenerateInput): ScheduleResult {
  const settings = input.settings;
  const days = weekDays(input.weekStart);
  // seuls les salariés sous contrat cette semaine, heures au prorata des jours couverts
  const employees = input.employees
    .filter((e) => e.is_active && inContractDuringWeek(e, input.weekStart))
    .map((e) => forWeek(e, input.weekStart))
    .sort((a, b) => a.sort_order - b.sort_order || a.first_name.localeCompare(b.first_name));

  const warnings: string[] = [];
  const templates = new Map<string, DayTemplate>();
  for (const t of input.templates) templates.set(`${t.weekday}|${t.service}`, t);

  const assignments: Assignment[] = [];
  const minShift = settings.min_shift_hours * 60;

  // --- Cases verrouillées (modifications manuelles conservées) ---------------
  for (const locked of input.lockedShifts ?? []) {
    if (!days.includes(locked.day)) continue;
    assignments.push({
      employee_id: locked.employee_id,
      day: locked.day,
      weekday: isoWeekday(locked.day),
      service: locked.service,
      role: locked.role,
      start: toMinutes(locked.start_time),
      end: toMinutes(locked.end_time),
      core: true,
      manual: true,
      note: locked.note,
    });
  }

  const serviceTimes = new Map<string, { start: number; end: number }>();
  for (const day of days) {
    const weekday = isoWeekday(day);
    for (const service of ["midi", "soir"] as Service[]) {
      const tpl = templates.get(`${weekday}|${service}`);
      if (!tpl || !tpl.is_open) continue;
      serviceTimes.set(`${day}|${service}`, {
        start: toMinutes(tpl.start_time),
        end: toMinutes(tpl.end_time),
      });
    }
  }

  const ctx: Context = {
    input,
    settings,
    employees,
    days,
    serviceTimes,
    restDays: new Map(),
    optionalRest: new Map(),
  };
  planRestDays(ctx, templates, assignments);

  // --- 1. Construction des postes à pourvoir --------------------------------
  const slots: Slot[] = [];
  for (const day of days) {
    const weekday = isoWeekday(day);
    for (const service of ["midi", "soir"] as Service[]) {
      const times = serviceTimes.get(`${day}|${service}`);
      if (!times) continue;
      const needs = input.needs
        .filter((n) => n.weekday === weekday && n.service === service)
        .sort((a, b) => a.role.localeCompare(b.role));
      for (const need of needs) {
        const covered = assignments.filter(
          (a) => a.day === day && a.service === service && a.role === need.role,
        ).length;
        for (let i = covered; i < need.quantity; i++) {
          slots.push({ day, weekday, service, role: need.role, start: times.start, end: times.end });
        }
      }
    }
  }

  // --- 2. Affectation : on traite en priorité les postes les plus rares -----
  const unfilled: Slot[] = [];
  const remaining = slots.slice();
  while (remaining.length > 0) {
    let bestIndex = 0;
    let bestCandidates: Employee[] = [];
    let bestCount = Number.POSITIVE_INFINITY;

    remaining.forEach((slot, index) => {
      const candidates = employees.filter((e) => isEligible(e, slot, assignments, ctx));
      if (candidates.length < bestCount) {
        bestCount = candidates.length;
        bestIndex = index;
        bestCandidates = candidates;
      }
    });

    const slot = remaining.splice(bestIndex, 1)[0];
    if (bestCandidates.length === 0) {
      // dernier recours : on rappelle quelqu'un sur un repos de confort
      bestCandidates = employees.filter((e) => isEligible(e, slot, assignments, ctx, true));
    }
    if (bestCandidates.length === 0) {
      unfilled.push(slot);
      continue;
    }

    const coreTaken = assignments.some(
      (a) => a.day === slot.day && a.service === slot.service && a.role === slot.role && a.core,
    );

    // ce poste ouvre le service : la compétence ouverture pèse lourd
    const isOpening = slot.role !== "wrap" && !coreTaken;

    const chosen = bestCandidates
      .map((e) => ({ e, s: scoreCandidate(e, slot, assignments, settings, isOpening) }))
      .sort((a, b) => b.s - a.s || a.e.first_name.localeCompare(b.e.first_name))[0].e;
    releaseRest(ctx, chosen.id, slot.day);

    assignments.push({
      employee_id: chosen.id,
      day: slot.day,
      weekday: slot.weekday,
      service: slot.service,
      role: slot.role,
      start: slot.start,
      end: slot.end,
      core: slot.role !== "wrap" && !coreTaken,
      manual: false,
      note: null,
    });
  }

  // --- 2 bis. Rattrapage par échange de postes ------------------------------
  let stillEmpty = fillRemaining(unfilled, assignments, ctx);

  // --- 3. Arrivée anticipée (livraison) ------------------------------------
  for (const day of days) {
    const weekday = isoWeekday(day);
    for (const service of ["midi", "soir"] as Service[]) {
      const tpl = templates.get(`${weekday}|${service}`);
      if (!tpl || !tpl.is_open || !tpl.early_start) continue;
      const early = toMinutes(tpl.early_start);
      const group = assignments.filter((a) => a.day === day && a.service === service && !a.manual);
      if (group.length === 0 || group.some((a) => a.start <= early)) continue;
      // la livraison ouvre le service : on prend d'abord quelqu'un de formé
      const trained = (id: string) =>
        employees.find((e) => e.id === id)?.skills.includes("ouverture") ? 1 : 0;
      const target = group
        .slice()
        .sort(
          (a, b) =>
            trained(b.employee_id) - trained(a.employee_id) ||
            deficit(b.employee_id, assignments, employees) -
              deficit(a.employee_id, assignments, employees) ||
            a.employee_id.localeCompare(b.employee_id),
        )[0];
      target.start = early;
      target.note = target.note ?? "Livraison";
    }
  }

  // --- 4. Fermeture à deux : les renforts partent plus tôt, en décalé -------
  for (const group of groupServices(assignments, serviceTimes)) {
    const flexible = group.members.filter((a) => !a.core && !a.manual);
    if (group.members.length - flexible.length < 2) continue; // il faut garder le binôme de fermeture
    flexible
      .slice()
      .sort((a, b) => a.employee_id.localeCompare(b.employee_id))
      .forEach((a, index) => {
        const target = group.end - STAGGER_MINUTES * (index + 1);
        if (target - a.start >= minShift) a.end = target;
      });
  }

  // --- 5. Ajustement aux heures de contrat ---------------------------------
  // la règle d'ouverture est appliquée avant l'équilibrage pour que les heures
  // perdues par une arrivée décalée soient rattrapées ailleurs
  enforceOpeningSkill(assignments, employees, serviceTimes, minShift);
  rebalance(assignments, employees, ctx);
  trimOvertime(assignments, employees, minShift);
  addReinforcements(assignments, employees, ctx, minShift);

  // --- 5 bis. Dernier rattrapage -------------------------------------------
  // L'équilibrage des heures libère parfois la personne qui manquait : on
  // repasse sur les postes vacants avant de renoncer.
  stillEmpty = fillRemaining(stillEmpty, assignments, ctx);
  for (const slot of stillEmpty) {
    warnings.push(
      `Poste non pourvu : ${WEEKDAY_LABEL[slot.weekday].toLowerCase()} ${slot.service} — ${slot.role}.`,
    );
  }

  // --- 5 ter. Ouverture réservée aux personnes formées ----------------------
  enforceOpeningSkill(assignments, employees, serviceTimes, minShift);

  // --- 6. Contrôles ---------------------------------------------------------
  warnings.push(...checkCoverage(assignments, employees, serviceTimes));

  const shifts = assignments
    .slice()
    .sort(
      (a, b) =>
        a.day.localeCompare(b.day) ||
        (a.service === b.service ? 0 : a.service === "midi" ? -1 : 1) ||
        a.start - b.start,
    )
    .map((a) => {
      const times = serviceTimes.get(`${a.day}|${a.service}`);
      return {
        employee_id: a.employee_id,
        day: a.day,
        service: a.service,
        role: a.role,
        start_time: toHHMM(a.start),
        end_time: toHHMM(a.end),
        is_opener: times ? a.start <= times.start : false,
        is_closer: times ? a.end >= times.end : false,
        is_manual: a.manual,
        note: a.note,
      };
    });

  return { shifts, totals: buildTotals(employees, assignments), warnings };
}

// ---------------------------------------------------------------------------
// Répartition des jours de repos
// ---------------------------------------------------------------------------

/**
 * Décide les jours de repos AVANT de remplir les postes : sans cela le premier
 * jour de la semaine consomme tout le personnel disponible et la fin de semaine
 * se retrouve à découvert.
 */
function planRestDays(
  ctx: Context,
  templates: Map<string, DayTemplate>,
  locked: Assignment[],
): void {
  const { days, employees, settings, input } = ctx;

  const quantity = (weekday: number, service: Service, role: Role) => {
    const tpl = templates.get(`${weekday}|${service}`);
    if (!tpl || !tpl.is_open) return 0;
    return input.needs
      .filter((n) => n.weekday === weekday && n.service === service && n.role === role)
      .reduce((sum, n) => sum + n.quantity, 0);
  };

  // Nombre de personnes distinctes nécessaires chaque jour, au total et par poste.
  const demand = new Map<string, { total: number; roles: Map<Role, number> }>();
  for (const day of days) {
    const weekday = isoWeekday(day);
    const roles = new Map<Role, number>();
    let midi = 0;
    let soir = 0;
    for (const role of ["salle", "plancha", "wrap"] as Role[]) {
      const m = quantity(weekday, "midi", role);
      const s = quantity(weekday, "soir", role);
      midi += m;
      soir += s;
      const distinct = settings.allow_split_shifts ? Math.max(m, s) : m + s;
      if (distinct > 0) roles.set(role, distinct);
    }
    demand.set(day, {
      total: settings.allow_split_shifts ? Math.max(midi, soir) : midi + soir,
      roles,
    });
  }

  const off = ctx.restDays;
  const comfort = ctx.optionalRest;
  for (const employee of employees) {
    comfort.set(employee.id, new Set<string>());
    const forced = new Set<string>();
    for (const day of days) {
      const weekday = isoWeekday(day);
      if (employee.respect_fixed_rest && employee.fixed_rest_days.includes(weekday)) forced.add(day);
      if (isOnLeave(employee.id, day, input.leaves)) forced.add(day);
      if (!inContract(employee, day)) forced.add(day);
      const fullDayOff = input.availabilities.some(
        (a) => a.employee_id === employee.id && a.day === day && a.service === null,
      );
      if (fullDayOff) forced.add(day);
    }
    off.set(employee.id, forced);
  }

  /**
   * Marge restante si `candidate` ne travaille pas ce jour-là : négative dès
   * qu'un poste ne peut plus être pourvu (contrôle de type "condition de Hall").
   */
  const margin = (day: string, candidate: string) => {
    const present = employees.filter((e) => e.id !== candidate && !off.get(e.id)!.has(day));
    const need = demand.get(day)!;
    let result = present.length - need.total;
    for (const [role, count] of need.roles) {
      const skilled = present.filter((e) => e.skills.includes(role)).length;
      result = Math.min(result, skilled - count);
    }
    return result;
  };

  const dayHours = settings.allow_split_shifts ? SPLIT_DAY_HOURS : SINGLE_DAY_HOURS;

  // Les petits contrats choisissent leurs repos en premier : ils ont besoin de
  // moins de jours travaillés, ce qui laisse les journées aux gros contrats.
  const ordered = employees
    .slice()
    .sort((a, b) => a.contract_hours - b.contract_hours || a.first_name.localeCompare(b.first_name));

  const pickFor = (employee: Employee, minMargin: number | null) => {
    const mine = off.get(employee.id)!;
    const lockedDays = new Set(
      locked.filter((a) => a.employee_id === employee.id).map((a) => a.day),
    );
    const candidates = days
      .filter((day) => !mine.has(day) && !lockedDays.has(day))
      .map((day) => ({
        day,
        margin: margin(day, employee.id),
        adjacent: mine.has(addDays(day, -1)) || mine.has(addDays(day, 1)) ? 1 : 0,
      }))
      .filter((c) => minMargin === null || c.margin >= minMargin);
    if (candidates.length === 0) return null;
    candidates.sort(
      (a, b) =>
        b.margin - a.margin ||
        (settings.prefer_consecutive_rest ? b.adjacent - a.adjacent : 0) ||
        a.day.localeCompare(b.day),
    );
    mine.add(candidates[0].day);
    return candidates[0].day;
  };

  const maxWorkDays = Math.max(1, 7 - settings.min_rest_days_per_week);
  const plan = ordered.map((employee) => {
    const taken = off.get(employee.id)!.size;
    const neededWorkDays = Math.min(
      maxWorkDays,
      Math.max(1, Math.ceil(employee.contract_hours / dayHours)),
    );
    const mandatory = Math.max(0, 7 - maxWorkDays - taken);
    return {
      employee,
      mandatory,
      optional: Math.max(0, 7 - neededWorkDays - taken - mandatory),
    };
  });

  // Les repos légaux d'abord, pour toute l'équipe : sinon les petits contrats
  // prenaient leurs jours de confort avant que les autres n'aient posé leurs
  // repos obligatoires, et un poste se retrouvait sans personne formée.
  for (const line of plan) {
    for (let i = 0; i < line.mandatory; i++) pickFor(line.employee, null);
  }

  // repos de confort : seulement si l'équipe reste large ce jour-là
  for (const line of plan) {
    for (let i = 0; i < line.optional; i++) {
      const day = pickFor(line.employee, 1);
      if (!day) break;
      comfort.get(line.employee.id)!.add(day);
    }
  }
}

/**
 * Nouvelle tentative sur les postes restés vacants : d'abord une personne
 * encore libre, sinon un échange de postes à l'intérieur du service. Sans cela
 * un wrap du samedi soir pouvait rester non pourvu alors que l'équipe était au
 * complet, uniquement à cause de l'ordre de remplissage.
 */
function fillRemaining(unfilled: Slot[], assignments: Assignment[], ctx: Context): Slot[] {
  const stillEmpty: Slot[] = [];
  for (const slot of unfilled) {
    const direct = ctx.employees
      .filter((e) => isEligible(e, slot, assignments, ctx, true))
      .map((e) => ({ e, s: scoreCandidate(e, slot, assignments, ctx.settings) }))
      .sort((a, b) => b.s - a.s || a.e.first_name.localeCompare(b.e.first_name))[0]?.e;

    if (direct) {
      releaseRest(ctx, direct.id, slot.day);
      assignments.push({
        employee_id: direct.id,
        day: slot.day,
        weekday: slot.weekday,
        service: slot.service,
        role: slot.role,
        start: slot.start,
        end: slot.end,
        core:
          slot.role !== "wrap" &&
          !assignments.some(
            (a) =>
              a.day === slot.day &&
              a.service === slot.service &&
              a.role === slot.role &&
              a.core,
          ),
        manual: false,
        note: null,
      });
      continue;
    }

    if (!swapIntoSlot(slot, assignments, ctx)) stillEmpty.push(slot);
  }
  return stillEmpty;
}

function swapIntoSlot(slot: Slot, assignments: Assignment[], ctx: Context): boolean {
  const byId = new Map(ctx.employees.map((e) => [e.id, e]));
  const movable = assignments.filter(
    (a) =>
      a.day === slot.day &&
      a.service === slot.service &&
      a.role !== slot.role &&
      !a.manual &&
      (byId.get(a.employee_id)?.skills.includes(slot.role) ?? false),
  );

  for (const current of movable) {
    const freed: Slot = {
      day: current.day,
      weekday: current.weekday,
      service: current.service,
      role: current.role,
      start: current.start,
      end: current.end,
    };
    const others = assignments.filter((a) => a !== current);
    const replacement = ctx.employees
      .filter((e) => e.id !== current.employee_id)
      .filter((e) => isEligible(e, freed, others, ctx, true))
      .map((e) => ({ e, s: scoreCandidate(e, freed, others, ctx.settings) }))
      .sort((a, b) => b.s - a.s || a.e.first_name.localeCompare(b.e.first_name))[0]?.e;
    if (!replacement) continue;

    assignments.push({ ...current, employee_id: replacement.id });
    releaseRest(ctx, replacement.id, freed.day);

    current.role = slot.role;
    current.start = slot.start;
    current.end = slot.end;
    current.note = null;
    current.core =
      slot.role !== "wrap" &&
      !assignments.some(
        (a) =>
          a !== current &&
          a.day === slot.day &&
          a.service === slot.service &&
          a.role === slot.role &&
          a.core,
      );
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Règles d'éligibilité
// ---------------------------------------------------------------------------

function isEligible(
  employee: Employee,
  slot: Slot,
  assignments: Assignment[],
  ctx: Context,
  relaxComfortRest = false,
): boolean {
  const { settings, input } = ctx;
  if (!employee.skills.includes(slot.role)) return false;
  if (ctx.restDays.get(employee.id)?.has(slot.day)) {
    const isComfort = ctx.optionalRest.get(employee.id)?.has(slot.day) ?? false;
    if (!relaxComfortRest || !isComfort) return false;
  }

  const mine = assignments.filter((a) => a.employee_id === employee.id);

  // déjà positionné sur ce service
  if (mine.some((a) => a.day === slot.day && a.service === slot.service)) return false;

  // hors des dates du contrat
  if (!inContract(employee, slot.day)) return false;

  // indisponibilité sur ce service précis
  const unavailable = input.availabilities.some(
    (a) =>
      a.employee_id === employee.id &&
      a.day === slot.day &&
      (a.service === null || a.service === slot.service),
  );
  if (unavailable) return false;

  const worksThisDay = mine.some((a) => a.day === slot.day);

  // coupure (midi + soir le même jour)
  if (worksThisDay) {
    if (!settings.allow_split_shifts) return false;
    if (countSplitDays(mine) >= settings.max_split_shifts_week) return false;
  } else {
    const daysWorked = new Set(mine.map((a) => a.day)).size;
    if (daysWorked + 1 > 7 - settings.min_rest_days_per_week) return false;
    if (consecutiveRunWith(mine, slot.day) > settings.max_consecutive_days) return false;
  }

  // repos de 11 heures entre deux journées
  if (settings.enforce_rest_11h) {
    const previous = mine.filter((a) => a.day === addDays(slot.day, -1));
    if (previous.length > 0) {
      const latest = Math.max(...previous.map((a) => a.end));
      if (24 * 60 - latest + slot.start < 11 * 60) return false;
    }
    const next = mine.filter((a) => a.day === addDays(slot.day, 1));
    if (next.length > 0) {
      const earliest = Math.min(...next.map((a) => a.start));
      if (24 * 60 - slot.end + earliest < 11 * 60) return false;
    }
  }

  return true;
}

function scoreCandidate(
  employee: Employee,
  slot: Slot,
  assignments: Assignment[],
  settings: Settings,
  /** Le poste ouvre le service : la personne formée est nettement préférée. */
  isOpening = false,
): number {
  const mine = assignments.filter((a) => a.employee_id === employee.id);
  const planned = mine.reduce((sum, a) => sum + (a.end - a.start), 0);
  const contract = employee.contract_hours * 60;
  const slotLength = slot.end - slot.start;

  // priorité 1 : combler le déficit d'heures
  let score = (contract - planned) / 10;

  // dépassement du contrat fortement pénalisé
  if (planned + slotLength > contract) score -= 40;

  // compétences d'ouverture / fermeture pour les postes qui tiennent le service
  if (slot.role !== "wrap") {
    if (employee.skills.includes("ouverture")) score += isOpening ? OPENING_BONUS : 12;
    if (employee.skills.includes("fermeture")) score += 12;
  }

  // éviter les coupures inutiles
  if (mine.some((a) => a.day === slot.day)) score -= 15;

  // regrouper les jours travaillés pour obtenir des repos consécutifs
  if (settings.prefer_consecutive_rest) {
    const worksYesterday = mine.some((a) => a.day === addDays(slot.day, -1));
    const worksTomorrow = mine.some((a) => a.day === addDays(slot.day, 1));
    if (worksYesterday || worksTomorrow) score += 6;
  }

  // les polyvalents sont gardés pour les postes difficiles
  score -= employee.skills.filter((s) => s === "salle" || s === "plancha" || s === "wrap").length;

  return score;
}

// ---------------------------------------------------------------------------
// Ajustement des heures
// ---------------------------------------------------------------------------

/**
 * Transfère les shifts des salariés en dépassement vers ceux qui n'ont pas
 * atteint leur contrat, tant que les règles restent respectées.
 */
function rebalance(assignments: Assignment[], employees: Employee[], ctx: Context) {
  const excessOf = (employee: Employee) =>
    totalMinutes(assignments, employee.id) - employee.contract_hours * 60;

  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    const over = employees
      .filter((e) => excessOf(e) > 15)
      .sort((a, b) => excessOf(b) - excessOf(a));

    for (const employee of over) {
      const mine = assignments
        .filter((a) => a.employee_id === employee.id && !a.manual)
        .sort((a, b) => b.end - b.start - (a.end - a.start));

      for (const shift of mine) {
        const duration = shift.end - shift.start;
        if (duration > excessOf(employee) + 60) continue; // le transfert créerait un trou trop grand
        const others = assignments.filter((a) => a !== shift);
        const slot: Slot = {
          day: shift.day,
          weekday: shift.weekday,
          service: shift.service,
          role: shift.role,
          start: shift.start,
          end: shift.end,
        };
        const receiver = employees
          .filter((other) => other.id !== employee.id)
          .filter((other) => -excessOf(other) >= duration)
          .filter((other) => isEligible(other, slot, others, ctx, true))
          .sort((a, b) => excessOf(a) - excessOf(b))[0];
        if (!receiver) continue;
        shift.employee_id = receiver.id;
        releaseRest(ctx, receiver.id, shift.day);
        changed = true;
        break;
      }
    }
    if (!changed) break;
  }
}

function trimOvertime(assignments: Assignment[], employees: Employee[], minShift: number) {
  for (const employee of employees) {
    let excess = totalMinutes(assignments, employee.id) - employee.contract_hours * 60;
    if (excess <= 14) continue;
    const flexible = assignments
      .filter((a) => a.employee_id === employee.id && !a.core && !a.manual)
      .sort((a, b) => b.end - b.start - (a.end - a.start));
    for (const shift of flexible) {
      if (excess <= 14) break;
      const room = shift.end - shift.start - minShift;
      if (room <= 0) continue;
      const cut = roundQuarter(Math.min(excess, room));
      if (cut <= 0) continue;
      shift.end -= cut;
      excess -= cut;
    }
  }
}

function addReinforcements(
  assignments: Assignment[],
  employees: Employee[],
  ctx: Context,
  minShift: number,
) {
  const { settings } = ctx;
  for (const employee of employees) {
    // un renfort vient d'abord en wrap, poste le plus facile à ajouter
    const roles = (["wrap", "salle", "plancha"] as Role[]).filter((r) =>
      employee.skills.includes(r),
    );
    if (roles.length === 0) continue;

    let guard = 0;
    while (guard++ < 14) {
      const missing = employee.contract_hours * 60 - totalMinutes(assignments, employee.id);
      if (missing < minShift) break;

      const options: { slot: Slot; staff: number }[] = [];
      for (const [key, times] of ctx.serviceTimes) {
        const [day, service] = key.split("|") as [string, Service];
        const staff = assignments.filter((a) => a.day === day && a.service === service).length;
        if (staff === 0 || staff >= settings.max_staff_per_service) continue;
        const slot: Slot = {
          day,
          weekday: isoWeekday(day),
          service,
          role: roles[0],
          start: times.start,
          end: times.end,
        };
        if (!isEligible(employee, slot, assignments, ctx)) continue;
        options.push({ slot, staff });
      }
      if (options.length === 0) break;

      // on renforce d'abord les services les moins staffés, puis les plus longs
      options.sort(
        (a, b) =>
          a.staff - b.staff ||
          b.slot.end - b.slot.start - (a.slot.end - a.slot.start) ||
          a.slot.day.localeCompare(b.slot.day),
      );
      const { slot, staff } = options[0];
      const end = Math.max(slot.start + minShift, slot.end - STAGGER_MINUTES * Math.max(0, staff - 1));
      const start = Math.max(slot.start, end - roundQuarter(Math.min(missing, end - slot.start)));
      if (end - start < minShift) break;

      assignments.push({
        employee_id: employee.id,
        day: slot.day,
        weekday: slot.weekday,
        service: slot.service,
        role: slot.role,
        start,
        end,
        core: false,
        manual: false,
        note: "Renfort",
      });
    }
  }
}

/**
 * Seules les personnes formées à l'ouverture commencent à l'heure d'ouverture.
 * Les autres arrivent une demi-heure plus tard — sauf s'il faut absolument
 * quelqu'un sur leur poste pour tenir le binôme salle + plancha d'ouverture,
 * ou si personne n'est formé sur ce service (un contrôle le signale alors).
 */
function enforceOpeningSkill(
  assignments: Assignment[],
  employees: Employee[],
  serviceTimes: Map<string, { start: number; end: number }>,
  minShift: number,
) {
  const byId = new Map(employees.map((e) => [e.id, e]));
  const trained = (a: Assignment) =>
    byId.get(a.employee_id)?.skills.includes("ouverture") ?? false;

  for (const group of groupServices(assignments, serviceTimes)) {
    const openers = group.members.filter((a) => a.start <= group.start);
    if (!openers.some(trained)) continue;

    for (const role of ["salle", "plancha", "wrap"] as Role[]) {
      const sameRole = openers.filter((a) => a.role === role);
      // le binôme d'ouverture doit rester complet : si personne n'est formé sur
      // ce poste, la première personne garde son horaire d'arrivée
      const keep =
        role === "wrap" || sameRole.some(trained)
          ? null
          : (sameRole.find((a) => a.start < group.start) ?? sameRole[0] ?? null);

      for (const shift of sameRole) {
        if (trained(shift) || shift === keep) continue;
        // arrivée anticipée (livraison) et cases saisies à la main : on ne touche pas
        if (shift.start < group.start || shift.manual) continue;
        const start = shift.start + STAGGER_MINUTES;
        if (shift.end - start >= minShift) shift.start = start;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Contrôles et totaux
// ---------------------------------------------------------------------------

function checkCoverage(
  assignments: Assignment[],
  employees: Employee[],
  serviceTimes: Map<string, { start: number; end: number }>,
): string[] {
  const warnings: string[] = [];
  const byId = new Map(employees.map((e) => [e.id, e]));

  for (const group of groupServices(assignments, serviceTimes)) {
    const label = `${WEEKDAY_LABEL[isoWeekday(group.day)].toLowerCase()} ${group.service}`;
    const openers = group.members.filter((a) => a.start <= group.start);
    const closers = group.members.filter((a) => a.end >= group.end);

    if (!openers.some((a) => byId.get(a.employee_id)?.skills.includes("ouverture"))) {
      warnings.push(`Aucune personne formée à l'ouverture le ${label}.`);
    }
    if (!closers.some((a) => byId.get(a.employee_id)?.skills.includes("fermeture"))) {
      warnings.push(`Aucune personne formée à la fermeture le ${label}.`);
    }
    for (const moment of [
      { list: openers, what: "l'ouverture" },
      { list: closers, what: "la fermeture" },
    ]) {
      const hasSalle = moment.list.some((a) => a.role === "salle");
      const hasPlancha = moment.list.some((a) => a.role === "plancha");
      if (!hasSalle || !hasPlancha) {
        warnings.push(`Binôme salle + plancha incomplet à ${moment.what} le ${label}.`);
      }
    }
  }
  return warnings;
}

function buildTotals(employees: Employee[], assignments: Assignment[]): EmployeeTotal[] {
  return employees.map((employee) => {
    const mine = assignments.filter((a) => a.employee_id === employee.id);
    const planned = mine.reduce((sum, a) => sum + (a.end - a.start), 0) / 60;
    return {
      employee_id: employee.id,
      first_name: employee.first_name,
      contract_hours: employee.contract_hours,
      planned_hours: planned,
      delta_hours: planned - employee.contract_hours,
      days_worked: new Set(mine.map((a) => a.day)).size,
      split_days: countSplitDays(mine),
    };
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function groupServices(
  assignments: Assignment[],
  serviceTimes: Map<string, { start: number; end: number }>,
) {
  const map = new Map<string, Assignment[]>();
  for (const a of assignments) {
    const key = `${a.day}|${a.service}`;
    map.set(key, [...(map.get(key) ?? []), a]);
  }
  return Array.from(map.entries()).map(([key, members]) => {
    const [day, service] = key.split("|") as [string, Service];
    const times = serviceTimes.get(key);
    return {
      day,
      service,
      members,
      start: times?.start ?? Math.min(...members.map((m) => m.start)),
      end: times?.end ?? Math.max(...members.map((m) => m.end)),
    };
  });
}

function isOnLeave(employeeId: string, day: string, leaves: LeaveRequest[]): boolean {
  return leaves.some(
    (l) =>
      l.employee_id === employeeId &&
      l.status === "approved" &&
      day >= l.start_day &&
      day <= l.end_day,
  );
}

function totalMinutes(assignments: Assignment[], employeeId: string): number {
  return assignments
    .filter((a) => a.employee_id === employeeId)
    .reduce((sum, a) => sum + (a.end - a.start), 0);
}

function deficit(employeeId: string, assignments: Assignment[], employees: Employee[]): number {
  const employee = employees.find((e) => e.id === employeeId);
  if (!employee) return 0;
  return employee.contract_hours * 60 - totalMinutes(assignments, employeeId);
}

function countSplitDays(mine: Assignment[]): number {
  const byDay = new Map<string, Set<Service>>();
  for (const a of mine) {
    const set = byDay.get(a.day) ?? new Set<Service>();
    set.add(a.service);
    byDay.set(a.day, set);
  }
  return Array.from(byDay.values()).filter((s) => s.size > 1).length;
}

/** Longueur de la plus longue série de jours travaillés si on ajoute `day`. */
function consecutiveRunWith(mine: Assignment[], day: string): number {
  const worked = new Set(mine.map((a) => a.day));
  worked.add(day);
  let run = 1;
  let cursor = addDays(day, -1);
  while (worked.has(cursor)) {
    run++;
    cursor = addDays(cursor, -1);
  }
  cursor = addDays(day, 1);
  while (worked.has(cursor)) {
    run++;
    cursor = addDays(cursor, 1);
  }
  return run;
}
