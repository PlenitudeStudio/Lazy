import { describe, expect, it } from "vitest";
import { computeConsumption } from "./production";
import { Product, Recipe, RecipeItem } from "./types";

function product(id: string, name: string, quantity: number, unit = "L"): Product {
  return {
    id,
    name,
    supplier_id: null,
    category: null,
    unit,
    pack_size: 1,
    pack_label: "colis",
    min_quantity: 0,
    quantity,
    is_active: true,
    sort_order: 0,
  };
}

function recipe(id: string, name: string): Recipe {
  return { id, name, category: null, note: null, steps: null, is_active: true, sort_order: 0 };
}

function item(recipe_id: string, product_id: string, quantity: number): RecipeItem {
  return { id: `${recipe_id}-${product_id}`, recipe_id, product_id, quantity };
}

const PRODUCTS = [
  product("base", "Base barbecue", 10, "unité"),
  product("jack", "Jack Daniel's", 1),
  product("cafe", "Extrait de café", 0.5),
  product("miel", "Miel", 2, "kg"),
];

const RECIPES = [recipe("bbq", "Sauce barbecue"), recipe("miel", "Sauce miel"), recipe("vide", "Recette vide")];

const ITEMS = [
  item("bbq", "base", 3),
  item("bbq", "jack", 0.1),
  item("bbq", "cafe", 0.035),
  item("miel", "base", 1),
  item("miel", "miel", 0.4),
];

describe("computeConsumption", () => {
  it("retire les quantités de la recette", () => {
    const effect = computeConsumption([{ recipe_id: "bbq", times: 1 }], RECIPES, ITEMS, PRODUCTS);
    const base = effect.lines.find((l) => l.product_id === "base")!;
    const jack = effect.lines.find((l) => l.product_id === "jack")!;
    const cafe = effect.lines.find((l) => l.product_id === "cafe")!;
    expect(base.required).toBe(3);
    expect(base.resulting).toBe(7);
    expect(jack.required).toBe(0.1);
    expect(jack.resulting).toBe(0.9);
    expect(cafe.required).toBe(0.035);
    expect(cafe.resulting).toBe(0.465);
    expect(effect.shortages).toHaveLength(0);
  });

  it("multiplie les quantités par le nombre de fois", () => {
    const effect = computeConsumption([{ recipe_id: "bbq", times: 3 }], RECIPES, ITEMS, PRODUCTS);
    const base = effect.lines.find((l) => l.product_id === "base")!;
    expect(base.required).toBe(9);
    expect(base.resulting).toBe(1);
  });

  it("additionne les recettes qui partagent un ingrédient", () => {
    const effect = computeConsumption(
      [
        { recipe_id: "bbq", times: 2 },
        { recipe_id: "miel", times: 1 },
      ],
      RECIPES,
      ITEMS,
      PRODUCTS,
    );
    const base = effect.lines.find((l) => l.product_id === "base")!;
    expect(base.required).toBe(7); // 2 x 3 + 1
    expect(base.resulting).toBe(3);
  });

  it("signale le stock insuffisant sans descendre sous zéro", () => {
    const effect = computeConsumption([{ recipe_id: "bbq", times: 5 }], RECIPES, ITEMS, PRODUCTS);
    const jack = effect.lines.find((l) => l.product_id === "jack")!;
    expect(jack.required).toBe(0.5);
    expect(jack.resulting).toBe(0.5);
    const base = effect.lines.find((l) => l.product_id === "base")!;
    expect(base.required).toBe(15);
    expect(base.applied).toBe(10);
    expect(base.missing).toBe(5);
    expect(base.resulting).toBe(0);
    expect(effect.shortages.map((s) => s.name)).toEqual(["Base barbecue"]);
  });

  it("signale les recettes sans ingrédient", () => {
    const effect = computeConsumption([{ recipe_id: "vide", times: 1 }], RECIPES, ITEMS, PRODUCTS);
    expect(effect.lines).toHaveLength(0);
    expect(effect.emptyRecipes).toEqual(["Recette vide"]);
  });

  it("ignore un produit supprimé de la base", () => {
    const effect = computeConsumption(
      [{ recipe_id: "bbq", times: 1 }],
      RECIPES,
      [...ITEMS, item("bbq", "disparu", 2)],
      PRODUCTS,
    );
    expect(effect.lines.some((l) => l.product_id === "disparu")).toBe(false);
    expect(effect.lines).toHaveLength(3);
  });

  it("traite un nombre de fois invalide comme une seule fois", () => {
    const effect = computeConsumption(
      [{ recipe_id: "bbq", times: Number.NaN }],
      RECIPES,
      ITEMS,
      PRODUCTS,
    );
    expect(effect.lines.find((l) => l.product_id === "base")!.required).toBe(3);
  });
});
