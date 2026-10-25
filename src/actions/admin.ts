"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { hashPin, requireAdmin } from "@/lib/auth";
import { ActionState, bool, int, intList, list, num, str } from "@/lib/form";
import { reportFailure } from "@/lib/incidents";
import { MIN_RETENTION_DAYS } from "@/lib/queries";
import { Role, Service, Skill, SKILLS } from "@/lib/types";
import { cleanCategoryName } from "@/lib/categories";
import { toHHMM, toMinutes } from "@/lib/time";

// --- Personnel --------------------------------------------------------------

export async function saveEmployee(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const id = str(form, "id");
    const firstName = str(form, "first_name");
    if (!firstName) return { error: "Le prénom est obligatoire." };

    const skills = list(form, "skills").filter((s): s is Skill => SKILLS.includes(s as Skill));
    const payload = {
      first_name: firstName,
      contract_hours: Math.max(0, num(form, "contract_hours", 35)),
      skills,
      fixed_rest_days: intList(form, "fixed_rest_days").filter((d) => d >= 1 && d <= 7),
      respect_fixed_rest: bool(form, "respect_fixed_rest"),
      hours_balance: num(form, "hours_balance", 0),
      is_active: bool(form, "is_active"),
      sort_order: int(form, "sort_order", 0),
    };

    const contractStart = str(form, "contract_start") || null;
    const contractEnd = str(form, "contract_end") || null;
    const isDay = (value: string | null) => value === null || /^\d{4}-\d{2}-\d{2}$/.test(value);
    if (!isDay(contractStart) || !isDay(contractEnd)) return { error: "Date de contrat invalide." };
    if (contractStart && contractEnd && contractEnd < contractStart) {
      return { error: "La fin de contrat ne peut pas précéder son début." };
    }

    const pin = str(form, "pin");
    if (pin && !/^\d{4}$/.test(pin)) return { error: "Le code PIN doit contenir 4 chiffres." };
    const withPin = pin ? { ...payload, pin_hash: hashPin(pin) } : payload;
    const withDates = { ...withPin, contract_start: contractStart, contract_end: contractEnd };

    const write = (row: typeof withPin) =>
      id ? db().from("employees").update(row).eq("id", id) : db().from("employees").insert(row);

    let { error } = await write(withDates);
    // sans la migration 010, les colonnes de dates n'existent pas encore
    let datesSkipped = false;
    if (error && /contract_(start|end)/.test(error.message)) {
      datesSkipped = true;
      ({ error } = await write(withPin));
    }
    if (error) return { error: error.message };

    revalidatePath("/admin/personnel");
    revalidatePath("/planning");
    revalidatePath("/connexion");
    const done = id ? "Salarié mis à jour." : "Salarié ajouté.";
    if (datesSkipped && (contractStart || contractEnd)) {
      return {
        warning: `${done} Les dates de contrat n'ont pas été enregistrées : exécutez d'abord la migration 010 dans Supabase (voir README).`,
      };
    }
    return { message: done };
  } catch (error) {
    return reportFailure(error, "admin");
  }
}

export async function deleteEmployee(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const { error } = await db().from("employees").delete().eq("id", str(form, "id"));
    if (error) return { error: error.message };
    revalidatePath("/admin/personnel");
    revalidatePath("/planning");
    return { message: "Salarié supprimé." };
  } catch (error) {
    return reportFailure(error, "admin");
  }
}

// --- Fournisseurs -----------------------------------------------------------

export async function saveSupplier(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const id = str(form, "id");
    const name = str(form, "name");
    if (!name) return { error: "Le nom du fournisseur est obligatoire." };

    const payload = {
      name,
      contact_name: str(form, "contact_name") || null,
      email: str(form, "email") || null,
      phone: str(form, "phone") || null,
      order_days: intList(form, "order_days").filter((d) => d >= 1 && d <= 7),
      delivery_days: intList(form, "delivery_days").filter((d) => d >= 1 && d <= 7),
      note: str(form, "note") || null,
      is_active: bool(form, "is_active"),
    };

    const { error } = id
      ? await db().from("suppliers").update(payload).eq("id", id)
      : await db().from("suppliers").insert(payload);
    if (error) return { error: error.message };

    revalidatePath("/admin/fournisseurs");
    revalidatePath("/commandes");
    return { message: id ? "Fournisseur mis à jour." : "Fournisseur ajouté." };
  } catch (error) {
    return reportFailure(error, "admin");
  }
}

export async function deleteSupplier(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const { error } = await db().from("suppliers").delete().eq("id", str(form, "id"));
    if (error) return { error: error.message };
    revalidatePath("/admin/fournisseurs");
    return { message: "Fournisseur supprimé (ses produits sont conservés)." };
  } catch (error) {
    return reportFailure(error, "admin");
  }
}

// --- Produits ---------------------------------------------------------------

export async function saveProduct(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const id = str(form, "id");
    const name = str(form, "name");
    if (!name) return { error: "Le nom du produit est obligatoire." };

    // la catégorie vient de la liste, ou d'une saisie libre pour en créer une
    const chosen = str(form, "category");
    const category =
      chosen === "__new__" ? cleanCategoryName(str(form, "category_new")) : chosen;
    if (chosen === "__new__" && category) {
      const { error } = await db().from("product_categories").insert({ name: category });
      if (error && error.code !== "23505" && error.code !== "42P01") {
        return { error: error.message };
      }
    }

    const payload = {
      name,
      supplier_id: str(form, "supplier_id") || null,
      category: category || null,
      unit: str(form, "unit", "piece") || "piece",
      pack_size: Math.max(0.01, num(form, "pack_size", 1)),
      pack_label: str(form, "pack_label", "carton") || "carton",
      min_quantity: Math.max(0, num(form, "min_quantity", 0)),
      is_active: bool(form, "is_active"),
      sort_order: int(form, "sort_order", 0),
    };
    const withQuantity = id ? payload : { ...payload, quantity: Math.max(0, num(form, "quantity", 0)) };

    const { error } = id
      ? await db().from("products").update(payload).eq("id", id)
      : await db().from("products").insert(withQuantity);
    if (error) return { error: error.message };

    revalidatePath("/admin/produits");
    revalidatePath("/stock");
    revalidatePath("/commandes");
    return { message: id ? "Produit mis à jour." : "Produit ajouté." };
  } catch (error) {
    return reportFailure(error, "admin");
  }
}

export async function deleteProduct(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const { error } = await db().from("products").delete().eq("id", str(form, "id"));
    if (error) return { error: error.message };
    revalidatePath("/admin/produits");
    revalidatePath("/stock");
    return { message: "Produit supprimé." };
  } catch (error) {
    return reportFailure(error, "admin");
  }
}

// --- Congés -----------------------------------------------------------------

export async function decideLeave(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const status = str(form, "status");
    if (!["approved", "rejected", "pending"].includes(status)) return { error: "Décision inconnue." };
    const { error } = await db()
      .from("leave_requests")
      .update({ status, decided_at: new Date().toISOString() })
      .eq("id", str(form, "id"));
    if (error) return { error: error.message };
    revalidatePath("/admin/conges");
    revalidatePath("/planning");
    return { message: status === "approved" ? "Congé validé." : "Demande refusée." };
  } catch (error) {
    return reportFailure(error, "admin");
  }
}

// --- Réglages ---------------------------------------------------------------

export async function saveSettings(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const payload = {
      restaurant_name: str(form, "restaurant_name", "Mon restaurant") || "Mon restaurant",
      min_rest_days_per_week: Math.min(6, Math.max(0, int(form, "min_rest_days_per_week", 2))),
      max_consecutive_days: Math.min(7, Math.max(1, int(form, "max_consecutive_days", 6))),
      prefer_consecutive_rest: bool(form, "prefer_consecutive_rest"),
      enforce_rest_11h: bool(form, "enforce_rest_11h"),
      allow_split_shifts: bool(form, "allow_split_shifts"),
      max_split_shifts_week: Math.max(0, int(form, "max_split_shifts_week", 6)),
      min_shift_hours: Math.max(0.5, num(form, "min_shift_hours", 3)),
      max_staff_per_service: Math.max(2, int(form, "max_staff_per_service", 4)),
      retention_days: Math.max(MIN_RETENTION_DAYS, int(form, "retention_days", MIN_RETENTION_DAYS)),
      updated_at: new Date().toISOString(),
    };
    const { error } = await db().from("settings").update(payload).eq("id", 1);
    if (error) return { error: error.message };
    revalidatePath("/admin/reglages");
    return { message: "Réglages enregistrés." };
  } catch (error) {
    return reportFailure(error, "admin");
  }
}

/** Horaires d'ouverture et besoins en personnel, pour les 7 jours. */
export async function saveDayTemplates(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const templates = [];
    const needs = [];

    for (let weekday = 1; weekday <= 7; weekday++) {
      for (const service of ["midi", "soir"] as Service[]) {
        const prefix = `${weekday}_${service}`;
        const start = str(form, `${prefix}_start`);
        const end = str(form, `${prefix}_end`);
        const isOpen = bool(form, `${prefix}_open`);
        if (!start || !end) continue;
        if (toMinutes(end) <= toMinutes(start)) {
          return { error: `Horaires incohérents (jour ${weekday}, ${service}).` };
        }
        const early = str(form, `${prefix}_early`);
        templates.push({
          weekday,
          service,
          start_time: toHHMM(toMinutes(start)),
          end_time: toHHMM(toMinutes(end)),
          early_start: early ? toHHMM(toMinutes(early)) : null,
          is_open: isOpen,
        });
        for (const role of ["salle", "plancha", "wrap"] as Role[]) {
          needs.push({
            weekday,
            service,
            role,
            quantity: Math.max(0, int(form, `${prefix}_${role}`, 0)),
          });
        }
      }
    }

    const { error } = await db().from("day_templates").upsert(templates, {
      onConflict: "weekday,service",
    });
    if (error) return { error: error.message };

    const { error: needsError } = await db()
      .from("role_needs")
      .upsert(
        needs.filter((n) => n.quantity > 0),
        { onConflict: "weekday,service,role" },
      );
    if (needsError) return { error: needsError.message };

    // les postes ramenés à zéro sont retirés
    for (const need of needs.filter((n) => n.quantity === 0)) {
      await db()
        .from("role_needs")
        .delete()
        .eq("weekday", need.weekday)
        .eq("service", need.service)
        .eq("role", need.role);
    }

    revalidatePath("/admin/shifts");
    revalidatePath("/planning");
    return { message: "Horaires et besoins enregistrés." };
  } catch (error) {
    return reportFailure(error, "admin");
  }
}
