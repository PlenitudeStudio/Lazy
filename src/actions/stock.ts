"use server";

import { revalidatePath } from "next/cache";
import { adjustStock, db, unwrap } from "@/lib/db";
import { requireAdmin, requireSession } from "@/lib/auth";
import { ActionState, num, str } from "@/lib/form";
import { reportFailure } from "@/lib/incidents";
import { MovementKind, Product } from "@/lib/types";

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

async function applyMovement(
  productId: string,
  delta: number,
  kind: MovementKind,
  note: string | null,
): Promise<ActionState> {
  const session = await requireSession();
  const product = unwrap(
    await db().from("products").select("*").eq("id", productId).maybeSingle(),
  ) as Product | null;
  if (!product) return { error: "Produit introuvable." };

  const change = await adjustStock(productId, delta);
  if (!change) return { error: "Le stock n'a pas pu être mis à jour, réessayez." };
  const { applied, resulting } = change;
  if (applied === 0) return { error: "Aucune quantité à enregistrer." };

  const { error } = await db().from("stock_movements").insert({
    product_id: productId,
    employee_id: session.role === "employee" ? session.id : null,
    author: session.name,
    kind,
    delta: applied,
    resulting,
    note,
  });
  if (error) return { error: error.message };

  revalidatePath("/stock");
  revalidatePath("/commandes");
  return {
    message: `${product.name} : ${applied > 0 ? "+" : ""}${applied} ${product.unit} (stock ${resulting}).`,
  };
}

/** Sortie de stock du quotidien. */
export async function removeStock(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    const quantity = num(form, "quantity");
    if (quantity <= 0) return { error: "Saisissez une quantité positive." };
    const packs = num(form, "pack_size", 1);
    const multiplier = str(form, "mode") === "pack" ? Math.max(packs, 1) : 1;
    return applyMovement(str(form, "product_id"), -quantity * multiplier, "sortie", str(form, "note") || null);
  } catch (error) {
    return reportFailure(error, "stock");
  }
}

/** Sortie ou réception selon le bouton choisi (« direction » = out | in). */
export async function moveStock(prev: ActionState, form: FormData): Promise<ActionState> {
  return str(form, "direction") === "in" ? addStock(prev, form) : removeStock(prev, form);
}

/** Réception de marchandise. */
export async function addStock(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    const quantity = num(form, "quantity");
    if (quantity <= 0) return { error: "Saisissez une quantité positive." };
    const packs = num(form, "pack_size", 1);
    const multiplier = str(form, "mode") === "pack" ? Math.max(packs, 1) : 1;
    return applyMovement(str(form, "product_id"), quantity * multiplier, "reception", str(form, "note") || null);
  } catch (error) {
    return reportFailure(error, "stock");
  }
}

/**
 * Inventaire complet : pour chaque produit saisi, le stock est remplacé par la
 * quantité réellement comptée et l'écart est tracé.
 */
export async function saveInventory(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    const session = await requireSession();
    const products = (unwrap(await db().from("products").select("*").eq("is_active", true)) ??
      []) as Product[];

    const note = str(form, "note") || "Inventaire";
    let counted = 0;
    let gaps = 0;
    const details: string[] = [];

    for (const product of products) {
      const raw = str(form, `qty_${product.id}`);
      if (raw === "") continue;
      const target = Number.parseFloat(raw.replace(",", "."));
      if (!Number.isFinite(target) || target < 0) continue;

      counted += 1;
      const resulting = round2(target);
      const delta = round2(resulting - product.quantity);
      if (delta === 0) continue;

      gaps += 1;
      details.push(
        `${product.name} ${delta > 0 ? "+" : ""}${delta} ${product.unit}`,
      );

      const { error } = await db()
        .from("products")
        .update({ quantity: resulting })
        .eq("id", product.id);
      if (error) return { error: error.message };

      const { error: movementError } = await db().from("stock_movements").insert({
        product_id: product.id,
        employee_id: session.role === "employee" ? session.id : null,
        author: session.name,
        kind: "inventaire",
        delta,
        resulting,
        note,
      });
      if (movementError) return { error: movementError.message };
    }

    if (counted === 0) return { error: "Aucune quantité saisie." };

    revalidatePath("/stock");
    revalidatePath("/stock/inventaire");
    revalidatePath("/commandes");

    return {
      message:
        gaps === 0
          ? `Inventaire enregistré : ${counted} produit(s) comptés, aucun écart.`
          : `Inventaire enregistré : ${counted} produit(s) comptés, ${gaps} écart(s) — ${details.join(", ")}.`,
    };
  } catch (error) {
    return reportFailure(error, "stock");
  }
}

/** Correction d'inventaire : on saisit la quantité réellement présente. */
export async function setStock(_prev: ActionState, form: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const productId = str(form, "product_id");
    const target = num(form, "quantity", -1);
    if (target < 0) return { error: "Saisissez la quantité réellement en stock." };
    const product = unwrap(
      await db().from("products").select("*").eq("id", productId).maybeSingle(),
    ) as Product | null;
    if (!product) return { error: "Produit introuvable." };
    return applyMovement(productId, round2(target - product.quantity), "inventaire", "Inventaire");
  } catch (error) {
    return reportFailure(error, "stock");
  }
}
