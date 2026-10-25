import "server-only";
import { db, unwrap } from "./db";
import {
  Availability,
  DayTemplate,
  Employee,
  LeaveRequest,
  Product,
  ProductionItem,
  ProductionPlan,
  RestockItem,
  Recipe,
  RecipeItem,
  RoleNeed,
  Schedule,
  Settings,
  Shift,
  WeekBalance,
  StockMovement,
  Supplier,
} from "./types";
import { addDays, todayISO } from "./time";
import { ProductCategory } from "./categories";
import { Procedure } from "./procedures";

/**
 * Les plannings servent de décompte du temps de travail : ils doivent rester à
 * disposition de l'inspection du travail au moins un an (Code du travail,
 * art. D3171-16). Aucun réglage ne peut descendre en dessous.
 */
export const MIN_RETENTION_DAYS = 365;

const DEFAULT_SETTINGS: Settings = {
  id: 1,
  restaurant_name: "Mon restaurant",
  min_rest_days_per_week: 2,
  max_consecutive_days: 6,
  prefer_consecutive_rest: true,
  enforce_rest_11h: false,
  allow_split_shifts: true,
  max_split_shifts_week: 6,
  min_shift_hours: 3,
  max_staff_per_service: 4,
  retention_days: MIN_RETENTION_DAYS,
};

/**
 * Réglages de l'établissement. Si la ligne n'existe pas encore (script SQL
 * partiellement exécuté), on la recrée plutôt que de faire échouer la page.
 */
export async function getSettings(): Promise<Settings> {
  const data = unwrap(await db().from("settings").select("*").eq("id", 1).maybeSingle());
  if (data) return data as Settings;

  const created = await db().from("settings").insert(DEFAULT_SETTINGS).select("*").maybeSingle();
  return (created.data as Settings) ?? DEFAULT_SETTINGS;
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

/**
 * Écarts d'heures mémorisés à la publication des semaines. Sans la migration
 * 008, la liste est vide et le compteur se limite au compteur de départ.
 */
export async function listWeekBalances(upToWeek?: string): Promise<WeekBalance[]> {
  const query = db().from("week_balances").select("*").order("week_start");
  const result = await (upToWeek ? query.lte("week_start", upToWeek) : query);
  if (result.error) return [];
  return (result.data ?? []) as WeekBalance[];
}

export async function listShifts(scheduleId: string): Promise<Shift[]> {
  return (unwrap(
    await db().from("shifts").select("*").eq("schedule_id", scheduleId).order("day").order("start_time"),
  ) ?? []) as Shift[];
}

/**
 * Horaires d'une semaine, lus par date : la requête part en même temps que
 * celle du planning au lieu d'attendre son identifiant.
 */
export async function listShiftsForWeek(weekStart: string): Promise<Shift[]> {
  return (unwrap(
    await db()
      .from("shifts")
      .select("*")
      .gte("day", weekStart)
      .lte("day", addDays(weekStart, 6))
      .order("day")
      .order("start_time"),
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
  const limit = addDays(todayISO(), -Math.max(MIN_RETENTION_DAYS, retentionDays));
  const { error } = await db().from("schedules").delete().lt("week_start", limit);
  if (error) throw new Error(error.message);
}

// --- Recettes et production -------------------------------------------------

export async function listRecipes(onlyActive = false): Promise<Recipe[]> {
  let query = db().from("recipes").select("*").order("sort_order").order("name");
  if (onlyActive) query = query.eq("is_active", true);
  return (unwrap(await query) ?? []) as Recipe[];
}

export async function listRecipeItems(): Promise<RecipeItem[]> {
  return (unwrap(await db().from("recipe_items").select("*")) ?? []) as RecipeItem[];
}

export async function getProductionPlan(day: string): Promise<ProductionPlan | null> {
  return (unwrap(
    await db().from("production_plans").select("*").eq("day", day).maybeSingle(),
  )) as ProductionPlan | null;
}

/** Journées de production encore ouvertes, de la plus ancienne à la plus récente. */
export async function listProductionPlans(): Promise<ProductionPlan[]> {
  return (unwrap(
    await db()
      .from("production_plans")
      .select("*")
      .gte("day", addDays(todayISO(), -14))
      .order("day"),
  ) ?? []) as ProductionPlan[];
}

export async function listProductionItems(planIds: string[]): Promise<ProductionItem[]> {
  if (planIds.length === 0) return [];
  return (unwrap(
    await db().from("production_items").select("*").in("plan_id", planIds),
  ) ?? []) as ProductionItem[];
}

/** Les journées de production sont conservées deux mois. */
export async function purgeOldProductionPlans(): Promise<void> {
  await db().from("production_plans").delete().lt("day", addDays(todayISO(), -60));
}

export async function listProductCategories(): Promise<ProductCategory[]> {
  const result = await db()
    .from("product_categories")
    .select("*")
    .order("sort_order")
    .order("name");
  if (result.error) return []; // migration 004 non appliquée
  return (result.data ?? []) as ProductCategory[];
}

/** Procédures enregistrées. Sans la migration 006, la liste est vide. */
export async function listProcedures(): Promise<Procedure[]> {
  const result = await db().from("procedures").select("*").order("sort_order");
  if (result.error) return [];
  return (result.data ?? []) as Procedure[];
}

/** Produits à remonter de la réserve. Sans la migration 007, la liste est vide. */
export async function listRestockItems(planIds: string[]): Promise<RestockItem[]> {
  if (planIds.length === 0) return [];
  const result = await db().from("restock_items").select("*").in("plan_id", planIds);
  if (result.error) return [];
  return (result.data ?? []) as RestockItem[];
}
