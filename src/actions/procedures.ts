"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { ActionState, int, str } from "@/lib/form";
import { reportFailure } from "@/lib/incidents";
import { DEFAULT_SECTIONS, ProcedureDomain, sectionKey } from "@/lib/procedures";

function domainOf(form: FormData): ProcedureDomain {
  return str(form, "domain") === "service" ? "service" : "cuisine";
}

function refresh(domain: ProcedureDomain): void {
  revalidatePath(`/procedures/${domain}`);
}

/** Enregistre le texte d'une section (la crée si elle n'existait pas encore). */
export async function saveProcedure(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    const session = await requireAdmin();
    const domain = domainOf(form);
    const section = str(form, "section");
    if (!section) return { error: "Section inconnue." };

    const fallback = DEFAULT_SECTIONS[domain].find((entry) => entry.section === section);
    const title = str(form, "title") || fallback?.title || section;
    const content = str(form, "content");

    const { error } = await db().from("procedures").upsert(
      {
        domain,
        section,
        title,
        content: content || null,
        sort_order: int(form, "sort_order", 0),
        updated_at: new Date().toISOString(),
        updated_by: session.name,
      },
      { onConflict: "domain,section" },
    );
    if (error) return { error: error.message };

    refresh(domain);
    return { message: `« ${title} » enregistrée.` };
  } catch (error) {
    return reportFailure(error, "procedures");
  }
}

/** Ajoute une section libre, au-delà de celles prévues par défaut. */
export async function addProcedureSection(
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    const session = await requireAdmin();
    const domain = domainOf(form);
    const title = str(form, "title");
    if (!title) return { error: "Donnez un nom à la section." };

    const section = sectionKey(title);
    if (!section) return { error: "Ce nom ne peut pas servir de section." };
    if (DEFAULT_SECTIONS[domain].some((entry) => entry.section === section)) {
      return { error: "Cette section existe déjà." };
    }

    const { error } = await db().from("procedures").insert({
      domain,
      section,
      title,
      sort_order: int(form, "sort_order", 100),
      updated_by: session.name,
    });
    if (error) {
      if (error.code === "23505") return { error: "Cette section existe déjà." };
      return { error: error.message };
    }

    refresh(domain);
    return { message: `Section « ${title} » ajoutée.` };
  } catch (error) {
    return reportFailure(error, "procedures");
  }
}

/** Supprime une section ajoutée manuellement. */
export async function deleteProcedureSection(
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  try {
    await requireAdmin();
    const domain = domainOf(form);
    const section = str(form, "section");
    if (DEFAULT_SECTIONS[domain].some((entry) => entry.section === section)) {
      return { error: "Une section prévue par défaut ne peut pas être supprimée, seulement vidée." };
    }

    const { error } = await db()
      .from("procedures")
      .delete()
      .eq("domain", domain)
      .eq("section", section);
    if (error) return { error: error.message };

    refresh(domain);
    return { message: "Section supprimée." };
  } catch (error) {
    return reportFailure(error, "procedures");
  }
}
