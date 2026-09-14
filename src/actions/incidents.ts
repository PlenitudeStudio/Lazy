"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { reportFailure } from "@/lib/incidents";
import { ActionState, str } from "@/lib/form";

export async function resolveIncident(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const { error } = await db()
      .from("incidents")
      .update({ status: str(form, "status") === "new" ? "new" : "resolved" })
      .eq("id", str(form, "id"));
    if (error) return { error: error.message };
    revalidatePath("/admin/incidents");
    return { message: "Incident mis à jour." };
  } catch (error) {
    return reportFailure(error, "incidents");
  }
}

export async function deleteIncident(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const { error } = await db().from("incidents").delete().eq("id", str(form, "id"));
    if (error) return { error: error.message };
    revalidatePath("/admin/incidents");
    return { message: "Incident supprimé." };
  } catch (error) {
    return reportFailure(error, "incidents");
  }
}
