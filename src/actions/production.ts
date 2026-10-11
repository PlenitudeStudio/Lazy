"use server";

import { revalidatePath } from "next/cache";
import { adjustStock, db, unwrap } from "@/lib/db";
import { requireAdmin, requireSession } from "@/lib/auth";
import { ActionState, bool, int, list, num, str } from "@/lib/form";
import { reportFailure } from "@/lib/incidents";
import { computeConsumption } from "@/lib/production";
import {
  getProductionPlan,
  listProductionItems,
  listProducts,
  listRecipeItems,
  listRecipes,
  listRestockItems,
  purgeOldProductionPlans,
} from "@/lib/queries";
import { Product, ProductionItem, ProductionPlan } from "@/lib/types";
import { safeDay } from "@/lib/time";

// --- Recettes (administration) ---------------------------------------------

export async function saveRecipe(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const id = str(form, "id");
    const name = str(form, "name");
    if (!name) return { error: "Le nom de la recette est obligatoire." };

    const payload = {
      name,
      category: str(form, "category") || null,
      note: str(form, "note") || null,
      steps: str(form, "steps") || null,
      is_active: bool(form, "is_active"),
      sort_order: int(form, "sort_order", 0),
    };

    const recipeId = id
      ? ((await db().from("recipes").update(payload).eq("id", id).select("id").maybeSingle()).data as
          | { id: string }
          | null
        )?.id ?? id
      : (unwrap(await db().from("recipes").insert(payload).select("id").single()) as { id: string }).id;

    // les ingrédients sont réenregistrés en bloc : plus simple et sans écart
    const productIds = list(form, "ingredient_product");
    const quantities = list(form, "ingredient_quantity");
    const rows: { recipe_id: string; product_id: string; quantity: number }[] = [];
    productIds.forEach((productId, index) => {
      const quantity = Number.parseFloat((quantities[index] ?? "").replace(",", "."));
      if (!productId || !Number.isFinite(quantity) || quantity <= 0) return;
      if (rows.some((row) => row.product_id === productId)) return;
      rows.push({ recipe_id: recipeId, product_id: productId, quantity });
    });

    const { error: deleteError } = await db().from("recipe_items").delete().eq("recipe_id", recipeId);
    if (deleteError) return { error: deleteError.message };
    if (rows.length > 0) {
      const { error } = await db().from("recipe_items").insert(rows);
      if (error) return { error: error.message };
    }

    revalidatePath("/admin/production");
    revalidatePath("/production");
    revalidatePath("/production/a-realiser");
    return {
      message:
        rows.length > 0
          ? `Recette enregistrée avec ${rows.length} ingrédient(s).`
          : "Recette enregistrée, sans ingrédient : le stock ne bougera pas.",
    };
  } catch (error) {
    return reportFailure(error, "production");
  }
}

export async function deleteRecipe(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const { error } = await db().from("recipes").delete().eq("id", str(form, "id"));
    if (error) return { error: error.message };
    revalidatePath("/admin/production");
    revalidatePath("/production");
    revalidatePath("/production/a-realiser");
    return { message: "Recette supprimée." };
  } catch (error) {
    return reportFailure(error, "production");
  }
}

// --- Journée de production --------------------------------------------------

/** Enregistre les recettes à préparer pour une journée. */
/**
 * Insère les lignes « à faire » d'une journée. Une recette déjà réalisée ou un
 * produit déjà remonté peut être redemandé le même jour : la base l'accepte
 * depuis la migration 009. Sans elle, l'ancien index refuse le doublon — on
 * enregistre alors les nouveautés et on signale ce qui n'a pas pu l'être.
 */
async function insertPlanRows(
  table: "production_items" | "restock_items",
  rows: Record<string, unknown>[],
  withoutDone: Record<string, unknown>[],
): Promise<{ error?: string; skipped: number }> {
  if (rows.length === 0) return { skipped: 0 };
  const { error } = await db().from(table).insert(rows);
  if (!error) return { skipped: 0 };
  if (error.code !== "23505") return { error: error.message, skipped: 0 };

  const skipped = rows.length - withoutDone.length;
  if (withoutDone.length === 0) return { skipped };
  const { error: retry } = await db().from(table).insert(withoutDone);
  return retry ? { error: retry.message, skipped: 0 } : { skipped };
}

export async function savePlan(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    const session = await requireSession();
    const day = safeDay(str(form, "day"), "");
    if (!day) return { error: "Choisissez la journée concernée." };

    const selected = list(form, "recipe")
      .map((recipeId) => ({
        recipe_id: recipeId,
        times: Math.max(0.25, num(form, `times_${recipeId}`, 1)),
      }))
      .filter((entry) => entry.recipe_id);

    const restock = list(form, "product")
      .map((productId) => ({
        product_id: productId,
        quantity: Math.max(0.01, num(form, `restock_qty_${productId}`, 1)),
      }))
      .filter((entry) => entry.product_id);

    let plan = await getProductionPlan(day);
    if (!plan) {
      // une journée peut ne comporter qu'une remontée de cave, sans recette
      if (selected.length === 0 && restock.length === 0) {
        return { error: "Cochez au moins une recette ou un produit à remonter." };
      }
      plan = unwrap(
        await db()
          .from("production_plans")
          .insert({ day, created_by: session.name })
          .select("*")
          .single(),
      ) as ProductionPlan;
    }

    const existing = await listProductionItems([plan.id]);
    const done = existing.filter((item) => item.status === "done");

    // on ne touche jamais à ce qui a déjà été réalisé
    const { error: deleteError } = await db()
      .from("production_items")
      .delete()
      .eq("plan_id", plan.id)
      .eq("status", "todo");
    if (deleteError) return { error: deleteError.message };

    const rows = selected.map((entry) => ({
      plan_id: plan.id,
      recipe_id: entry.recipe_id,
      times: entry.times,
    }));
    const recipeInsert = await insertPlanRows(
      "production_items",
      rows,
      rows.filter((row) => !done.some((item) => item.recipe_id === row.recipe_id)),
    );
    if (recipeInsert.error) return { error: recipeInsert.error };

    // remontée de cave : on ne touche pas à ce qui a déjà été remonté
    const existingRestock = await listRestockItems([plan.id]);
    const restockDone = existingRestock.filter((item) => item.status === "done");
    await db().from("restock_items").delete().eq("plan_id", plan.id).eq("status", "todo");

    const restockRows = restock.map((entry) => ({
      plan_id: plan.id,
      product_id: entry.product_id,
      quantity: entry.quantity,
    }));
    const restockInsert = await insertPlanRows(
      "restock_items",
      restockRows,
      restockRows.filter((row) => !restockDone.some((item) => item.product_id === row.product_id)),
    );
    if (restockInsert.error) return { error: restockInsert.error };
    const skipped = recipeInsert.skipped + restockInsert.skipped;

    await db()
      .from("production_plans")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", plan.id);
    await purgeOldProductionPlans();

    revalidatePath("/production");
    revalidatePath("/production/a-realiser");
    revalidatePath("/production/remontee");

    const parts: string[] = [];
    const addedRecipes = rows.length - recipeInsert.skipped;
    const addedRestock = restockRows.length - restockInsert.skipped;
    if (addedRecipes > 0) parts.push(`${addedRecipes} recette(s) à réaliser`);
    if (addedRestock > 0) parts.push(`${addedRestock} produit(s) à remonter de cave`);
    const summary =
      parts.length > 0
        ? `${parts.join(" et ")} le ${day}. Retrouvez la liste dans les onglets correspondants.`
        : "Liste mise à jour.";

    if (skipped > 0) {
      return {
        warning: `${summary} En revanche ${skipped} ligne(s) déjà faite(s) n'ont pas pu être reprogrammées : la mise à jour 009 de la base n'est pas encore appliquée.`,
      };
    }
    return { message: summary };
  } catch (error) {
    return reportFailure(error, "production");
  }
}

/** Change le nombre de fois qu'une recette prévue doit être réalisée. */
export async function updatePlanItem(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireSession();
    const times = Math.max(0.25, num(form, "times", 1));
    const { data, error } = await db()
      .from("production_items")
      .update({ times })
      .eq("id", str(form, "id"))
      .eq("status", "todo")
      .select("id");
    if (error) return { error: error.message };
    if ((data ?? []).length === 0) {
      return { error: "Cette recette a déjà été réalisée : elle ne peut plus être modifiée." };
    }
    revalidatePath("/production");
    revalidatePath("/production/a-realiser");
    return { message: `Quantité mise à jour (× ${times}).` };
  } catch (error) {
    return reportFailure(error, "production");
  }
}

/** Supprime tout ce qui reste à faire pour une journée. */
export async function clearPlanDay(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireSession();
    const planId = str(form, "plan_id");
    if (!planId) return { error: "Journée introuvable." };

    const { data, error } = await db()
      .from("production_items")
      .delete()
      .eq("plan_id", planId)
      .eq("status", "todo")
      .select("id");
    if (error) return { error: error.message };

    // la journée disparaît si plus rien n'y figure
    const remaining = await listProductionItems([planId]);
    const remainingRestock = await listRestockItems([planId]);
    if (remaining.length === 0 && remainingRestock.length === 0) {
      await db().from("production_plans").delete().eq("id", planId);
    }

    revalidatePath("/production");
    revalidatePath("/production/a-realiser");
    return { message: `${(data ?? []).length} recette(s) retirée(s) de la journée.` };
  } catch (error) {
    return reportFailure(error, "production");
  }
}

/** Retire une recette prévue mais pas encore réalisée. */
export async function removePlanItem(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireSession();
    const { error } = await db()
      .from("production_items")
      .delete()
      .eq("id", str(form, "id"))
      .eq("status", "todo");
    if (error) return { error: error.message };
    revalidatePath("/production");
    revalidatePath("/production/a-realiser");
    return { message: "Recette retirée de la liste." };
  } catch (error) {
    return reportFailure(error, "production");
  }
}

/**
 * Enregistre ce qui a réellement été produit : les ingrédients sont retirés du
 * stock et chaque mouvement est tracé.
 */
export async function markProduced(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    const session = await requireSession();
    const itemIds = list(form, "item");
    if (itemIds.length === 0) return { error: "Cochez les recettes réalisées." };

    const planIds = list(form, "plan_id");
    const items = (await listProductionItems(planIds)).filter(
      (item) => itemIds.includes(item.id) && item.status === "todo",
    );
    if (items.length === 0) return { error: "Ces recettes ont déjà été enregistrées." };

    const [recipes, recipeItems, products] = await Promise.all([
      listRecipes(),
      listRecipeItems(),
      listProducts(),
    ]);

    const effect = computeConsumption(
      items.map((item: ProductionItem) => ({ recipe_id: item.recipe_id, times: item.times })),
      recipes,
      recipeItems,
      products,
    );

    const names = items
      .map((item) => recipes.find((recipe) => recipe.id === item.recipe_id)?.name)
      .filter(Boolean)
      .join(", ");

    // le retrait passe par la base, qui verrouille chaque ligne : deux
    // validations simultanées ne peuvent pas s'écraser l'une l'autre
    const shortages: { name: string; unit: string; missing: number }[] = [];
    for (const line of effect.lines) {
      const change = await adjustStock(line.product_id, -line.required);
      if (!change) continue;

      const consumed = Math.round(-change.applied * 1000) / 1000;
      const missing = Math.round((line.required - consumed) * 1000) / 1000;
      if (missing > 0) shortages.push({ name: line.name, unit: line.unit, missing });
      if (consumed === 0) continue;

      await db().from("stock_movements").insert({
        product_id: line.product_id,
        employee_id: session.role === "employee" ? session.id : null,
        author: session.name,
        kind: "sortie",
        delta: change.applied,
        resulting: change.resulting,
        note: `Production : ${names}`.slice(0, 200),
      });
    }

    const { error } = await db()
      .from("production_items")
      .update({ status: "done", done_by: session.name, done_at: new Date().toISOString() })
      .in(
        "id",
        items.map((item) => item.id),
      );
    if (error) return { error: error.message };

    revalidatePath("/production");
    revalidatePath("/production/a-realiser");
    revalidatePath("/stock");
    revalidatePath("/commandes");

    const parts = [`${items.length} recette(s) enregistrée(s), stock mis à jour.`];
    if (shortages.length > 0) {
      parts.push(
        `Stock insuffisant pour : ${shortages
          .map((line) => `${line.name} (il manquait ${line.missing} ${line.unit})`)
          .join(", ")}. Ces produits sont désormais à zéro : pensez à les recaler par un inventaire.`,
      );
    }
    if (effect.emptyRecipes.length > 0) {
      parts.push(`Sans ingrédient renseigné : ${effect.emptyRecipes.join(", ")}.`);
    }
    return { message: parts.join(" ") };
  } catch (error) {
    return reportFailure(error, "production");
  }
}

// --- Remontée de cave -------------------------------------------------------

/**
 * Enregistre ce qui a été remonté de la réserve : la sortie de stock a lieu à
 * ce moment, car le produit quitte alors la cave pour le service.
 */
export async function markRestocked(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    const session = await requireSession();
    const itemIds = list(form, "item");
    if (itemIds.length === 0) return { error: "Cochez les produits remontés." };

    const planIds = list(form, "plan_id");
    const items = (await listRestockItems(planIds)).filter(
      (item) => itemIds.includes(item.id) && item.status === "todo",
    );
    if (items.length === 0) return { error: "Ces produits ont déjà été remontés." };

    const products = await listProducts();
    const byId = new Map(products.map((product: Product) => [product.id, product]));

    const shortages: string[] = [];
    for (const item of items) {
      const product = byId.get(item.product_id);
      if (!product) continue;

      const change = await adjustStock(item.product_id, -item.quantity);
      if (!change) continue;

      const taken = Math.round(-change.applied * 1000) / 1000;
      const missing = Math.round((item.quantity - taken) * 1000) / 1000;
      if (missing > 0) shortages.push(`${product.name} (il manquait ${missing} ${product.unit})`);
      if (taken === 0) continue;

      await db().from("stock_movements").insert({
        product_id: item.product_id,
        employee_id: session.role === "employee" ? session.id : null,
        author: session.name,
        kind: "sortie",
        delta: change.applied,
        resulting: change.resulting,
        note: "Remontée de cave",
      });
    }

    const { error } = await db()
      .from("restock_items")
      .update({ status: "done", done_by: session.name, done_at: new Date().toISOString() })
      .in(
        "id",
        items.map((item) => item.id),
      );
    if (error) return { error: error.message };

    revalidatePath("/production/remontee");
    revalidatePath("/stock");
    revalidatePath("/commandes");

    const parts = [`${items.length} produit(s) remonté(s), stock mis à jour.`];
    if (shortages.length > 0) {
      parts.push(
        `Stock insuffisant pour : ${shortages.join(", ")}. Ces produits sont à zéro : pensez à les recaler par un inventaire.`,
      );
    }
    return { message: parts.join(" ") };
  } catch (error) {
    return reportFailure(error, "production");
  }
}

export async function updateRestockItem(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireSession();
    const quantity = Math.max(0.01, num(form, "quantity", 1));
    const { data, error } = await db()
      .from("restock_items")
      .update({ quantity })
      .eq("id", str(form, "id"))
      .eq("status", "todo")
      .select("id");
    if (error) return { error: error.message };
    if ((data ?? []).length === 0) {
      return { error: "Ce produit a déjà été remonté : il ne peut plus être modifié." };
    }
    revalidatePath("/production/remontee");
    return { message: `Quantité mise à jour (${quantity}).` };
  } catch (error) {
    return reportFailure(error, "production");
  }
}

export async function removeRestockItem(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireSession();
    const { error } = await db()
      .from("restock_items")
      .delete()
      .eq("id", str(form, "id"))
      .eq("status", "todo");
    if (error) return { error: error.message };
    revalidatePath("/production/remontee");
    revalidatePath("/production");
    return { message: "Produit retiré de la remontée." };
  } catch (error) {
    return reportFailure(error, "production");
  }
}

/** Vide la remontée de cave restante pour une journée. */
export async function clearRestockDay(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireSession();
    const planId = str(form, "plan_id");
    if (!planId) return { error: "Journée introuvable." };
    const { data, error } = await db()
      .from("restock_items")
      .delete()
      .eq("plan_id", planId)
      .eq("status", "todo")
      .select("id");
    if (error) return { error: error.message };
    revalidatePath("/production/remontee");
    return { message: `${(data ?? []).length} produit(s) retiré(s) de la remontée.` };
  } catch (error) {
    return reportFailure(error, "production");
  }
}
