"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { ActionState, str } from "@/lib/form";
import { Service } from "@/lib/types";
import { todayISO } from "@/lib/time";

/** Le salarié agit sur lui-même ; l'administrateur peut agir sur n'importe qui. */
async function targetEmployee(form: FormData): Promise<string> {
  const session = await requireSession();
  if (session.role === "employee") return session.id;
  const id = str(form, "employee_id");
  if (!id) throw new Error("Sélectionnez un salarié.");
  return id;
}

export async function addAvailability(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    const employeeId = await targetEmployee(form);
    const day = str(form, "day");
    if (!day) return { error: "Choisissez une date." };
    if (day < todayISO()) return { error: "Cette date est déjà passée." };

    const scope = str(form, "service", "jour");
    const service: Service | null = scope === "midi" || scope === "soir" ? scope : null;

    const { error } = await db()
      .from("availabilities")
      .insert({ employee_id: employeeId, day, service, reason: str(form, "reason") || null });
    if (error) {
      if (error.code === "23505") return { error: "Cette indisponibilité est déjà enregistrée." };
      return { error: error.message };
    }
    revalidatePath("/indisponibilites");
    revalidatePath("/planning");
    return { message: "Indisponibilité enregistrée." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function deleteAvailability(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    const session = await requireSession();
    const id = str(form, "id");
    let query = db().from("availabilities").delete().eq("id", id);
    if (session.role === "employee") query = query.eq("employee_id", session.id);
    const { error } = await query;
    if (error) return { error: error.message };
    revalidatePath("/indisponibilites");
    revalidatePath("/planning");
    return { message: "Indisponibilité supprimée." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function requestLeave(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    const employeeId = await targetEmployee(form);
    const start = str(form, "start_day");
    const end = str(form, "end_day") || start;
    if (!start) return { error: "Choisissez une date de début." };
    if (end < start) return { error: "La date de fin précède la date de début." };

    const { error } = await db().from("leave_requests").insert({
      employee_id: employeeId,
      start_day: start,
      end_day: end,
      note: str(form, "note") || null,
    });
    if (error) return { error: error.message };
    revalidatePath("/indisponibilites");
    revalidatePath("/admin/conges");
    return { message: "Demande envoyée, en attente de validation." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function cancelLeave(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    const session = await requireSession();
    const id = str(form, "id");
    let query = db().from("leave_requests").delete().eq("id", id);
    if (session.role === "employee") query = query.eq("employee_id", session.id).eq("status", "pending");
    const { error } = await query;
    if (error) return { error: error.message };
    revalidatePath("/indisponibilites");
    revalidatePath("/admin/conges");
    return { message: "Demande annulée." };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
