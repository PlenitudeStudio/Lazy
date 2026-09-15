"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { ActionState, list, str } from "@/lib/form";
import { reportFailure } from "@/lib/incidents";
import { cleanCategoryName } from "@/lib/categories";

function refresh(): void {
  revalidatePath("/admin/produits");
  revalidatePath("/stock");
  revalidatePath("/stock/inventaire");
}

/** Ajoute une catégorie à la liste proposée sur les fiches produits. */
export async function addCategory(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const name = cleanCategoryName(str(form, "name"));
    if (!name) return { error: "Saisissez un nom de catégorie." };

    const { error } = await db().from("product_categories").insert({ name });
    if (error) {
      if (error.code === "23505") return { error: `« ${name} » existe déjà.` };
      return { error: error.message };
    }
    refresh();
    return { message: `Catégorie « ${name} » ajoutée.` };
  } catch (error) {
    return reportFailure(error, "categories");
  }
}

/** Renomme une catégorie et reporte le nouveau nom sur toutes les fiches produits. */
export async function renameCategory(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const id = str(form, "id");
    const previous = str(form, "previous");
    const name = cleanCategoryName(str(form, "name"));
    if (!id || !name) return { error: "Nom de catégorie manquant." };
    if (name === previous) return { message: "Aucun changement." };

    const { error } = await db().from("product_categories").update({ name }).eq("id", id);
    if (error) {
      if (error.code === "23505") return { error: `« ${name} » existe déjà.` };
      return { error: error.message };
    }

    const { error: productsError } = await db()
      .from("products")
      .update({ category: name })
      .eq("category", previous);
    if (productsError) return { error: productsError.message };

    refresh();
    return { message: `« ${previous} » renommée en « ${name} » sur toutes les fiches.` };
  } catch (error) {
    return reportFailure(error, "categories");
  }
}

/** Retire une catégorie : les fiches concernées se retrouvent sans catégorie. */
export async function deleteCategory(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const name = str(form, "name");
    const { error } = await db().from("product_categories").delete().eq("id", str(form, "id"));
    if (error) return { error: error.message };
    if (name) await db().from("products").update({ category: null }).eq("category", name);
    refresh();
    return { message: `Catégorie « ${name} » supprimée.` };
  } catch (error) {
    return reportFailure(error, "categories");
  }
}

/** Regroupe plusieurs écritures sous une seule : les fiches sont réaffectées. */
export async function mergeCategories(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const target = cleanCategoryName(str(form, "target"));
    const sources = list(form, "source").filter((name) => name && name !== target);
    if (!target) return { error: "Choisissez la catégorie à conserver." };
    if (sources.length === 0) return { error: "Aucune écriture à regrouper." };

    const existing = await db().from("product_categories").select("id,name").eq("name", target);
    if ((existing.data ?? []).length === 0) {
      const { error } = await db().from("product_categories").insert({ name: target });
      if (error && error.code !== "23505") return { error: error.message };
    }

    let moved = 0;
    for (const source of sources) {
      const { data, error } = await db()
        .from("products")
        .update({ category: target })
        .eq("category", source)
        .select("id");
      if (error) return { error: error.message };
      moved += (data ?? []).length;
      await db().from("product_categories").delete().eq("name", source);
    }

    refresh();
    return {
      message: `${sources.length} écriture(s) regroupée(s) sous « ${target} » — ${moved} fiche(s) mise(s) à jour.`,
    };
  } catch (error) {
    return reportFailure(error, "categories");
  }
}

/** Ajoute à la liste les catégories déjà écrites sur des fiches produits. */
export async function importCategories(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const names = Array.from(new Set(list(form, "name").map(cleanCategoryName).filter(Boolean)));
    if (names.length === 0) return { message: "Rien à importer." };

    let added = 0;
    for (const name of names) {
      const { error } = await db().from("product_categories").insert({ name });
      if (!error) added += 1;
      else if (error.code !== "23505") return { error: error.message };
    }

    refresh();
    return { message: `${added} catégorie(s) ajoutée(s) à la liste.` };
  } catch (error) {
    return reportFailure(error, "categories");
  }
}
