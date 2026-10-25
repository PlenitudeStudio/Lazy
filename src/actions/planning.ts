"use server";

import { revalidatePath } from "next/cache";
import { db, unwrap } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { forWeek, inContractDuringWeek } from "@/lib/contract";
import { generateSchedule } from "@/lib/scheduler";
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
  purgeOldSchedules,
} from "@/lib/queries";
import { ActionState, str } from "@/lib/form";
import { reportFailure } from "@/lib/incidents";
import { weekDelta } from "@/lib/hours";
import { Role, Schedule, Service, Shift } from "@/lib/types";
import { addDays, formatDayShortFr, safeDay, toHHMM, toMinutes, weekStartOf } from "@/lib/time";

async function ensureSchedule(weekStart: string): Promise<string> {
  const existing = await getSchedule(weekStart);
  if (existing) return existing.id;
  const created = unwrap(
    await db().from("schedules").insert({ week_start: weekStart }).select("id").single(),
  ) as { id: string };
  return created.id;
}

/**
 * Mémorise l'écart d'heures de chaque salarié pour une semaine publiée. Le
 * compteur cumulé se reconstitue ensuite en additionnant ces écarts, semaine
 * après semaine : republier ou corriger une semaine réécrit simplement sa
 * ligne, sans jamais compter deux fois.
 *
 * `schedules.balance_applied` garde son sens d'origine : « l'écart de cette
 * semaine est logé dans le compteur de la fiche salarié ». Il ne reste vrai
 * que sans la table `week_balances` (migration 008 non appliquée).
 */
async function recordWeekBalance(schedule: Schedule): Promise<string | null> {
  const [employees, shifts] = await Promise.all([listEmployees(), listShifts(schedule.id)]);
  const existing = await listWeekBalances(schedule.week_start);
  const already = new Set(
    existing.filter((b) => b.week_start === schedule.week_start).map((b) => b.employee_id),
  );

  // salariés sous contrat cette semaine, heures au prorata des jours couverts
  const covered = employees
    .filter((employee) => inContractDuringWeek(employee, schedule.week_start))
    .map((employee) => forWeek(employee, schedule.week_start));

  const rows = covered.map((employee) => {
    const { worked, delta } = weekDelta(shifts, employee);
    return {
      employee_id: employee.id,
      week_start: schedule.week_start,
      worked_hours: worked,
      contract_hours: employee.contract_hours,
      delta_hours: delta,
      updated_at: new Date().toISOString(),
    };
  });

  const { error } = await db()
    .from("week_balances")
    .upsert(rows, { onConflict: "employee_id,week_start" });
  if (error) {
    if (error.code !== "42P01") return error.message;
    // Sans la migration 008, on retombe sur l'ancien fonctionnement : l'écart
    // est ajouté une fois au compteur de la fiche salarié.
    if (schedule.balance_applied) return null;
    for (const row of rows) {
      const employee = employees.find((e) => e.id === row.employee_id);
      if (!employee) continue;
      const balance = Math.round((employee.hours_balance + row.delta_hours) * 100) / 100;
      const { error: legacyError } = await db()
        .from("employees")
        .update({ hours_balance: balance })
        .eq("id", employee.id);
      if (legacyError) return legacyError.message;
    }
    await db().from("schedules").update({ balance_applied: true }).eq("id", schedule.id);
    return null;
  }

  // Semaines publiées avant la migration : leur écart est déjà inclus dans le
  // compteur de la fiche salarié. On l'en retire une fois, pour ne pas le
  // compter une seconde fois maintenant qu'il a sa propre ligne.
  if (schedule.balance_applied) {
    for (const row of rows) {
      if (already.has(row.employee_id)) continue;
      const employee = employees.find((e) => e.id === row.employee_id);
      if (!employee) continue;
      const corrected = Math.round((employee.hours_balance - row.delta_hours) * 100) / 100;
      const { error: fixError } = await db()
        .from("employees")
        .update({ hours_balance: corrected })
        .eq("id", employee.id);
      if (fixError) return fixError.message;
    }
    // la semaine a maintenant sa propre ligne : elle n'est plus dans le total
    await db().from("schedules").update({ balance_applied: false }).eq("id", schedule.id);
  }
  return null;
}

/**
 * Retire une semaine du compteur : elle n'est plus officielle. Renvoie `false`
 * si la migration 008 n'est pas appliquée — son écart est alors logé dans le
 * compteur de la fiche salarié, d'où on ne peut pas le retirer après coup.
 */
async function forgetWeekBalance(weekStart: string): Promise<boolean> {
  const { error } = await db().from("week_balances").delete().eq("week_start", weekStart);
  return !error;
}

/** La semaine sort du compteur, marqueur hérité compris. */
async function releaseWeekBalance(schedule: Schedule): Promise<void> {
  if (!(await forgetWeekBalance(schedule.week_start))) return;
  if (!schedule.balance_applied) return;
  await db().from("schedules").update({ balance_applied: false }).eq("id", schedule.id);
}

/** Met à jour le compteur si la semaine est déjà publiée. */
async function syncPublishedBalance(weekStart: string): Promise<void> {
  const schedule = await getSchedule(weekStart);
  if (schedule?.status === "published") await recordWeekBalance(schedule);
}

/** (Re)génère le planning de la semaine en conservant les cases modifiées à la main. */
export async function generateWeek(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const weekStart = weekStartOf(safeDay(str(form, "week_start")));
    const keepManual = form.get("keep_manual") !== null;

    const [settings, employees, templates, needs, leaves] = await Promise.all([
      getSettings(),
      listEmployees(true),
      getTemplates(),
      getNeeds(),
      listLeaves(),
    ]);
    const availabilities = await listAvailabilities(weekStart, addDays(weekStart, 6));

    const scheduleId = await ensureSchedule(weekStart);
    const existing = await listShifts(scheduleId);
    const locked = keepManual ? existing.filter((s) => s.is_manual) : [];

    const result = generateSchedule({
      weekStart,
      employees,
      templates,
      needs,
      settings,
      availabilities,
      leaves,
      lockedShifts: locked,
    });

    const { error: deleteError } = await db().from("shifts").delete().eq("schedule_id", scheduleId);
    if (deleteError) return { error: deleteError.message };

    if (result.shifts.length > 0) {
      const { error } = await db()
        .from("shifts")
        .insert(result.shifts.map((s) => ({ ...s, schedule_id: scheduleId })));
      if (error) return { error: error.message };
    }

    await db()
      .from("schedules")
      .update({ generated_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", scheduleId);

    await purgeOldSchedules(settings.retention_days);
    await syncPublishedBalance(weekStart);
    revalidatePath("/planning");

    const gaps = result.warnings.filter((w) => w.startsWith("Poste non pourvu"));
    if (gaps.length > 0) {
      // plusieurs fois le même poste : « samedi soir — wrap ×2 »
      const counted = new Map<string, number>();
      for (const gap of gaps) {
        const label = gap.replace("Poste non pourvu : ", "").replace(/\.$/, "");
        counted.set(label, (counted.get(label) ?? 0) + 1);
      }
      const listed = Array.from(counted, ([label, count]) =>
        count > 1 ? `${label} ×${count}` : label,
      );
      return {
        warning: `Planning généré, mais ${gaps.length} poste(s) restent sans personne : ${listed
          .slice(0, 4)
          .join(", ")}${listed.length > 4 ? "…" : ""}.`,
      };
    }
    return { message: "Planning généré." };
  } catch (error) {
    return reportFailure(error, "planning");
  }
}

/**
 * Recopie la semaine affichée sur la semaine suivante : les horaires sont
 * décalés de sept jours.
 */
export async function duplicateWeek(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const source = weekStartOf(safeDay(str(form, "week_start")));
    const target = addDays(source, 7);

    const sourceSchedule = await getSchedule(source);
    if (!sourceSchedule) return { error: "Cette semaine ne contient aucun horaire à recopier." };

    const sourceShifts = await listShifts(sourceSchedule.id);
    if (sourceShifts.length === 0) {
      return { error: "Cette semaine ne contient aucun horaire à recopier." };
    }

    const offset = 7;

    const scheduleId = await ensureSchedule(target);
    const { error: deleteError } = await db().from("shifts").delete().eq("schedule_id", scheduleId);
    if (deleteError) return { error: deleteError.message };

    const rows = sourceShifts.map((shift) => ({
      schedule_id: scheduleId,
      employee_id: shift.employee_id,
      day: addDays(shift.day, offset),
      service: shift.service,
      role: shift.role,
      start_time: shift.start_time,
      end_time: shift.end_time,
      is_opener: shift.is_opener,
      is_closer: shift.is_closer,
      // la copie n'est pas une retouche de cette semaine : pas de marqueur ✎
      is_manual: false,
      note: shift.note,
    }));

    const { error } = await db().from("shifts").insert(rows);
    if (error) return { error: error.message };

    await db()
      .from("schedules")
      .update({ status: "draft", updated_at: new Date().toISOString() })
      .eq("id", scheduleId);
    // la copie repart en brouillon : elle ne compte pas encore
    const targetSchedule = await getSchedule(target);
    if (targetSchedule) await releaseWeekBalance(targetSchedule);
    revalidatePath("/planning");

    return {
      message: `${rows.length} horaires recopiés sur la semaine du ${formatDayShortFr(target)}. Ouvrez-la pour vérifier les congés et les indisponibilités avant de publier.`,
    };
  } catch (error) {
    return reportFailure(error, "planning");
  }
}

/** Enregistre à la main les horaires d'une case (un salarié, un jour). */
export async function saveCell(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const weekStart = weekStartOf(safeDay(str(form, "week_start")));
    const employeeId = str(form, "employee_id");
    const day = safeDay(str(form, "day"), "");
    if (!employeeId || !day) return { error: "Case invalide." };

    const scheduleId = await ensureSchedule(weekStart);
    const rows: Omit<Shift, "id">[] = [];

    for (const service of ["midi", "soir"] as Service[]) {
      if (form.get(`${service}_enabled`) === null) continue;
      const start = str(form, `${service}_start`);
      const end = str(form, `${service}_end`);
      const role = str(form, `${service}_role`) as Role;
      if (!start || !end) continue;
      if (toMinutes(end) <= toMinutes(start)) {
        return { error: `Horaires du ${service} incohérents (fin avant le début).` };
      }
      rows.push({
        schedule_id: scheduleId,
        employee_id: employeeId,
        day,
        service,
        role: (["salle", "plancha", "wrap"] as Role[]).includes(role) ? role : "salle",
        start_time: toHHMM(toMinutes(start)),
        end_time: toHHMM(toMinutes(end)),
        is_opener: false,
        is_closer: false,
        is_manual: true,
        note: str(form, `${service}_note`) || null,
      });
    }

    const { error: deleteError } = await db()
      .from("shifts")
      .delete()
      .eq("schedule_id", scheduleId)
      .eq("employee_id", employeeId)
      .eq("day", day);
    if (deleteError) return { error: deleteError.message };

    if (rows.length > 0) {
      const { error } = await db().from("shifts").insert(rows);
      if (error) return { error: error.message };
    }

    await db().from("schedules").update({ updated_at: new Date().toISOString() }).eq("id", scheduleId);
    await syncPublishedBalance(weekStart);
    revalidatePath("/planning");
    return { message: rows.length > 0 ? "Case enregistrée." : "Case vidée." };
  } catch (error) {
    return reportFailure(error, "planning");
  }
}

/** Publie la semaine et reporte les écarts d'heures sur les compteurs. */
export async function publishWeek(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const weekStart = weekStartOf(safeDay(str(form, "week_start")));
    const schedule = await getSchedule(weekStart);
    if (!schedule) return { error: "Aucun planning à publier pour cette semaine." };

    const failure = await recordWeekBalance(schedule);
    if (failure) return { error: failure };

    const { error } = await db()
      .from("schedules")
      .update({ status: "published", updated_at: new Date().toISOString() })
      .eq("id", schedule.id);
    if (error) return { error: error.message };

    revalidatePath("/planning");
    revalidatePath("/admin/personnel");
    return { message: "Planning publié, compteurs d'heures mis à jour." };
  } catch (error) {
    return reportFailure(error, "planning");
  }
}

export async function unpublishWeek(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const weekStart = weekStartOf(safeDay(str(form, "week_start")));
    const schedule = await getSchedule(weekStart);
    if (!schedule) return { error: "Semaine introuvable." };
    const { error } = await db()
      .from("schedules")
      .update({ status: "draft", updated_at: new Date().toISOString() })
      .eq("id", schedule.id);
    if (error) return { error: error.message };

    // la semaine sort du compteur tant qu'elle n'est pas republiée
    await releaseWeekBalance(schedule);

    revalidatePath("/planning");
    revalidatePath("/admin/personnel");
    return { message: "Planning repassé en brouillon, ses heures sortent du compteur." };
  } catch (error) {
    return reportFailure(error, "planning");
  }
}

export async function clearWeek(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const weekStart = weekStartOf(safeDay(str(form, "week_start")));
    const schedule = await getSchedule(weekStart);
    if (!schedule) return { message: "Rien à effacer." };
    const { error } = await db().from("shifts").delete().eq("schedule_id", schedule.id);
    if (error) return { error: error.message };

    await releaseWeekBalance(schedule);

    revalidatePath("/planning");
    revalidatePath("/admin/personnel");
    return { message: "Semaine effacée." };
  } catch (error) {
    return reportFailure(error, "planning");
  }
}
