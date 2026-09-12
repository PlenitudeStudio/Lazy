import "server-only";
import { db, unwrap } from "./db";
import {
  Availability,
  DayTemplate,
  Employee,
  LeaveRequest,
  Product,
  RoleNeed,
  Schedule,
  Settings,
  Shift,
  StockMovement,
  Supplier,
} from "./types";
import { addDays, todayISO } from "./time";

export async function getSettings(): Promise<Settings> {
  const data = unwrap(await db().from("settings").select("*").eq("id", 1).maybeSingle());
  if (!data) throw new Error("Réglages introuvables : le script SQL a-t-il bien été exécuté ?");
  return data as Settings;
}

export async function listEmployees(onlyActive = false): Promise<Employee[]> {
  let query = db().from("employees").select("*").order("sort_order").order("first_name");
  if (onlyActive) query = query.eq("is_active", true);
  return (unwrap(await query) ?? []) as Employee[];
}

export async function getEmployee(id: string): Promise<Employee | null> {
  return (unwrap(await db().from("employees").select("*").eq("id", id).maybeSingle())) as Employee | null;
}

export async function listAvailabilities(from: string, to: string): Promise<Availability[]> {
  return (unwrap(
    await db().from("availabilities").select("*").gte("day", from).lte("day", to).order("day"),
  ) ?? []) as Availability[];
}

export async function listAvailabilitiesFor(employeeId: string): Promise<Availability[]> {
  return (unwrap(
    await db()
      .from("availabilities")
      .select("*")
      .eq("employee_id", employeeId)
      .gte("day", addDays(todayISO(), -31))
      .order("day"),
  ) ?? []) as Availability[];
}

export async function listLeaves(): Promise<LeaveRequest[]> {
  return (unwrap(
    await db()
      .from("leave_requests")
      .select("*")
      .gte("end_day", addDays(todayISO(), -62))
      .order("start_day"),
  ) ?? []) as LeaveRequest[];
}

export async function listLeavesFor(employeeId: string): Promise<LeaveRequest[]> {
  return (unwrap(
    await db()
      .from("leave_requests")
      .select("*")
      .eq("employee_id", employeeId)
      .order("start_day", { ascending: false }),
  ) ?? []) as LeaveRequest[];
}

export async function getTemplates(): Promise<DayTemplate[]> {
  return (unwrap(
    await db().from("day_templates").select("*").order("weekday").order("service"),
  ) ?? []) as DayTemplate[];
}

export async function getNeeds(): Promise<RoleNeed[]> {
  return (unwrap(
    await db().from("role_needs").select("*").order("weekday").order("service").order("role"),
  ) ?? []) as RoleNeed[];
}

export async function getSchedule(weekStart: string): Promise<Schedule | null> {
  return (unwrap(
    await db().from("schedules").select("*").eq("week_start", weekStart).maybeSingle(),
  )) as Schedule | null;
}

export async function listShifts(scheduleId: string): Promise<Shift[]> {
  return (unwrap(
    await db().from("shifts").select("*").eq("schedule_id", scheduleId).order("day").order("start_time"),
  ) ?? []) as Shift[];
}

export async function listSuppliers(): Promise<Supplier[]> {
  return (unwrap(await db().from("suppliers").select("*").order("name")) ?? []) as Supplier[];
}

export async function listProducts(): Promise<Product[]> {
  return (unwrap(
    await db().from("products").select("*").order("sort_order").order("name"),
  ) ?? []) as Product[];
}

export async function listMovements(limit = 60): Promise<StockMovement[]> {
  return (unwrap(
    await db().from("stock_movements").select("*").order("created_at", { ascending: false }).limit(limit),
  ) ?? []) as StockMovement[];
}

/** Supprime les plannings au-delà de la durée de conservation (31 jours). */
export async function purgeOldSchedules(retentionDays: number): Promise<void> {
  const limit = addDays(todayISO(), -Math.max(1, retentionDays));
  const { error } = await db().from("schedules").delete().lt("week_start", limit);
  if (error) throw new Error(error.message);
}
