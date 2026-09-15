import { Product, Recipe, RecipeItem } from "./types";

export type ConsumptionLine = {
  product_id: string;
  name: string;
  unit: string;
  /** Quantité théoriquement nécessaire. */
  required: number;
  /** Quantité présente en stock avant production. */
  available: number;
  /** Quantité réellement retirée (le stock ne descend pas sous zéro). */
  applied: number;
  /** Ce qui manquait en stock, à titre d'information. */
  missing: number;
  resulting: number;
};

export type ProductionEffect = {
  lines: ConsumptionLine[];
  /** Produits dont le stock était insuffisant. */
  shortages: ConsumptionLine[];
  /** Recettes sans aucun ingrédient renseigné. */
  emptyRecipes: string[];
};

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * Calcule ce que la production retire du stock. Une recette réalisée deux fois
 * consomme deux fois ses quantités ; un stock insuffisant descend à zéro et
 * l'écart est signalé, car la production a bien eu lieu en cuisine.
 */
export function computeConsumption(
  produced: { recipe_id: string; times: number }[],
  recipes: Recipe[],
  recipeItems: RecipeItem[],
  products: Product[],
): ProductionEffect {
  const byProduct = new Map<string, number>();
  const emptyRecipes: string[] = [];

  for (const entry of produced) {
    const times = Number.isFinite(entry.times) && entry.times > 0 ? entry.times : 1;
    const items = recipeItems.filter((item) => item.recipe_id === entry.recipe_id);
    if (items.length === 0) {
      const recipe = recipes.find((r) => r.id === entry.recipe_id);
      if (recipe) emptyRecipes.push(recipe.name);
      continue;
    }
    for (const item of items) {
      byProduct.set(item.product_id, (byProduct.get(item.product_id) ?? 0) + item.quantity * times);
    }
  }

  const lines: ConsumptionLine[] = [];
  for (const [product_id, rawRequired] of byProduct) {
    const product = products.find((p) => p.id === product_id);
    if (!product) continue;
    const required = round3(rawRequired);
    const available = product.quantity;
    const applied = round3(Math.min(required, Math.max(0, available)));
    lines.push({
      product_id,
      name: product.name,
      unit: product.unit,
      required,
      available,
      applied,
      missing: round3(Math.max(0, required - applied)),
      resulting: round3(Math.max(0, available - required)),
    });
  }

  lines.sort((a, b) => a.name.localeCompare(b.name, "fr"));

  return {
    lines,
    shortages: lines.filter((line) => line.missing > 0),
    emptyRecipes,
  };
}
