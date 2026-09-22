"use server";

import { revalidatePath } from "next/cache";
import { db, unwrap } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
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
  purgeOldSchedules,
} from "@/lib/queries";
import { ActionState, str } from "@/lib/form";
import { reportFailure } from "@/lib/incidents";
import { Role, Service, Shift } from "@/lib/types";
import { addDays, safeDay, toHHMM, toMinutes, weekStartOf } from "@/lib/time";

async function ensureSchedule(weekStart: string): Promise<string> {
  const existing = await getSchedule(weekStart);
  if (existing) return existing.id;
  const created = unwrap(
    await db().from("schedules").insert({ week_start: weekStart }).select("id").single(),
  ) as { id: string };
  return created.id;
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
          .join(", ")}${listed.length > 4 ? "…" : ""}. Le détail est juste en dessous.`,
      };
    }
    return {
      message:
        result.warnings.length > 0
          ? `Planning généré avec ${result.warnings.length} point(s) de vigilance.`
          : "Planning généré.",
    };
  } catch (error) {
    return reportFailure(error, "planning");
  }
}

/**
 * Recopie une semaine déjà établie sur une autre : les horaires sont décalés
 * du nombre de jours qui sépare les deux semaines.
 */
export async function duplicateWeek(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const target = weekStartOf(safeDay(str(form, "week_start")));
    const source = weekStartOf(safeDay(str(form, "source_week")));
    if (source === target) return { error: "Choisissez une autre semaine que celle affichée." };

    const sourceSchedule = await getSchedule(source);
    if (!sourceSchedule) return { error: "Aucun planning enregistré pour la semaine choisie." };

    const sourceShifts = await listShifts(sourceSchedule.id);
    if (sourceShifts.length === 0) {
      return { error: "La semaine choisie ne contient aucun horaire." };
    }

    const offset = Math.round(
      (Date.parse(`${target}T00:00:00Z`) - Date.parse(`${source}T00:00:00Z`)) / 86400000,
    );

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
    revalidatePath("/planning");

    return {
      message: `${rows.length} horaires recopiés. Vérifiez les congés et indisponibilités de cette semaine avant de publier.`,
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

    const [employees, shifts] = await Promise.all([listEmployees(), listShifts(schedule.id)]);

    if (!schedule.balance_applied) {
      for (const employee of employees) {
        const minutes = shifts
          .filter((s) => s.employee_id === employee.id)
          .reduce((sum, s) => sum + (toMinutes(s.end_time) - toMinutes(s.start_time)), 0);
        if (minutes === 0 && employee.contract_hours === 0) continue;
        const delta = minutes / 60 - employee.contract_hours;
        const balance = Math.round((employee.hours_balance + delta) * 100) / 100;
        const { error } = await db()
          .from("employees")
          .update({ hours_balance: balance })
          .eq("id", employee.id);
        if (error) return { error: error.message };
      }
    }

    const { error } = await db()
      .from("schedules")
      .update({ status: "published", balance_applied: true, updated_at: new Date().toISOString() })
      .eq("id", schedule.id);
    if (error) return { error: error.message };

    revalidatePath("/planning");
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
    revalidatePath("/planning");
    return { message: "Planning repassé en brouillon." };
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
    revalidatePath("/planning");
    return { message: "Semaine effacée." };
  } catch (error) {
    return reportFailure(error, "planning");
  }
}
