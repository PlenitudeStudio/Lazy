import { describe, expect, it } from "vitest";
import { auditCategories, categoryKey, cleanCategoryName, ProductCategory } from "./categories";
import { Product } from "./types";

function product(id: string, category: string | null): Product {
  return {
    id,
    name: `Produit ${id}`,
    supplier_id: null,
    category,
    unit: "kg",
    pack_size: 1,
    pack_label: "colis",
    min_quantity: 0,
    quantity: 0,
    is_active: true,
    sort_order: 0,
  };
}

function category(name: string): ProductCategory {
  return { id: name, name, sort_order: 0 };
}

describe("categoryKey", () => {
  it("rapproche les écritures d'une même catégorie", () => {
    expect(categoryKey("Boissons")).toBe(categoryKey("boisson"));
    expect(categoryKey("Épicerie")).toBe(categoryKey("epicerie"));
    expect(categoryKey("Produits frais")).toBe(categoryKey("produit  frais"));
    expect(categoryKey("Fruits & légumes")).toBe(categoryKey("fruits legumes"));
  });

  it("ne confond pas deux catégories différentes", () => {
    expect(categoryKey("Viande")).not.toBe(categoryKey("Poisson"));
    expect(categoryKey("Pain")).not.toBe(categoryKey("Pains secs"));
  });
});

describe("cleanCategoryName", () => {
  it("normalise l'écriture", () => {
    expect(cleanCategoryName("  boissons  ")).toBe("Boissons");
    expect(cleanCategoryName("produits   frais")).toBe("Produits frais");
    expect(cleanCategoryName("   ")).toBe("");
  });
});

describe("auditCategories", () => {
  it("compte l'usage de chaque catégorie", () => {
    const audit = auditCategories(
      [product("1", "Viande"), product("2", "Viande"), product("3", "Boissons"), product("4", null)],
      [category("Viande")],
    );
    const viande = audit.usage.find((item) => item.name === "Viande")!;
    expect(viande.count).toBe(2);
    expect(viande.listed).toBe(true);
  });

  it("repère les catégories écrites sur les fiches mais absentes de la liste", () => {
    const audit = auditCategories([product("1", "Boissons")], [category("Viande")]);
    expect(audit.missing).toEqual(["Boissons"]);
  });

  it("regroupe les doublons d'écriture et propose la plus utilisée", () => {
    const audit = auditCategories(
      [
        product("1", "Boissons"),
        product("2", "Boissons"),
        product("3", "boisson"),
        product("4", "BOISSONS"),
      ],
      [],
    );
    expect(audit.duplicates).toHaveLength(1);
    expect(audit.duplicates[0].canonical).toBe("Boissons");
    expect(audit.duplicates[0].variants.map((v) => v.name)).toEqual([
      "Boissons",
      "boisson",
      "BOISSONS",
    ]);
  });

  it("privilégie l'écriture déjà enregistrée dans la liste", () => {
    const audit = auditCategories(
      [product("1", "epicerie"), product("2", "epicerie"), product("3", "Épicerie")],
      [category("Épicerie")],
    );
    expect(audit.duplicates[0].canonical).toBe("Épicerie");
  });

  it("ne signale rien quand tout est cohérent", () => {
    const audit = auditCategories(
      [product("1", "Viande"), product("2", "Boissons")],
      [category("Viande"), category("Boissons")],
    );
    expect(audit.missing).toEqual([]);
    expect(audit.duplicates).toEqual([]);
    expect(audit.usage).toHaveLength(2);
  });

  it("ignore les catégories vides", () => {
    const audit = auditCategories([product("1", "  "), product("2", null)], []);
    expect(audit.usage).toEqual([]);
  });
});
