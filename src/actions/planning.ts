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
import { ActionState, str, failure } from "@/lib/form";
import { Role, Service, Shift } from "@/lib/types";
import { addDays, toHHMM, toMinutes, weekStartOf } from "@/lib/time";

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
    const weekStart = weekStartOf(str(form, "week_start"));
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

    return {
      message:
        result.warnings.length > 0
          ? `Planning généré avec ${result.warnings.length} point(s) de vigilance.`
          : "Planning généré.",
    };
  } catch (error) {
    return failure(error);
  }
}

/** Enregistre à la main les horaires d'une case (un salarié, un jour). */
export async function saveCell(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const weekStart = weekStartOf(str(form, "week_start"));
    const employeeId = str(form, "employee_id");
    const day = str(form, "day");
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
    return failure(error);
  }
}

/** Publie la semaine et reporte les écarts d'heures sur les compteurs. */
export async function publishWeek(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const weekStart = weekStartOf(str(form, "week_start"));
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
    return failure(error);
  }
}

export async function unpublishWeek(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const weekStart = weekStartOf(str(form, "week_start"));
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
    return failure(error);
  }
}

export async function clearWeek(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const weekStart = weekStartOf(str(form, "week_start"));
    const schedule = await getSchedule(weekStart);
    if (!schedule) return { message: "Rien à effacer." };
    const { error } = await db().from("shifts").delete().eq("schedule_id", schedule.id);
    if (error) return { error: error.message };
    revalidatePath("/planning");
    return { message: "Semaine effacée." };
  } catch (error) {
    return failure(error);
  }
}
