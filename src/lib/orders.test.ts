import { describe, expect, it } from "vitest";
import { buildOrderList, nextDayMatching, roundToPack } from "./orders";
import { Product, Supplier } from "./types";

function supplier(id: string, name: string, order: number[], delivery: number[]): Supplier {
  return {
    id,
    name,
    contact_name: null,
    email: null,
    phone: null,
    order_days: order,
    delivery_days: delivery,
    note: null,
    is_active: true,
  };
}

function product(
  id: string,
  name: string,
  supplier_id: string | null,
  quantity: number,
  min_quantity: number,
  pack_size = 1,
): Product {
  return {
    id,
    name,
    supplier_id,
    category: null,
    unit: "kg",
    pack_size,
    pack_label: "carton",
    min_quantity,
    quantity,
    is_active: true,
    sort_order: 0,
  };
}

const METRO = supplier("m", "Metro", [5], [1]); // commande vendredi, livraison lundi
const BOUCHER = supplier("b", "Boucherie", [2], [3]); // commande mardi, livraison mercredi

describe("roundToPack", () => {
  it("arrondit au conditionnement supérieur", () => {
    expect(roundToPack(7, 6)).toEqual({ packs: 2, toOrder: 12 });
    expect(roundToPack(6, 6)).toEqual({ packs: 1, toOrder: 6 });
    expect(roundToPack(0.5, 1)).toEqual({ packs: 1, toOrder: 1 });
  });

  it("ne commande rien quand le stock est suffisant", () => {
    expect(roundToPack(0, 6)).toEqual({ packs: 0, toOrder: 0 });
    expect(roundToPack(-3, 6)).toEqual({ packs: 0, toOrder: 0 });
  });
});

describe("nextDayMatching", () => {
  it("trouve la prochaine livraison", () => {
    // 2026-09-18 est un vendredi, prochaine livraison le lundi
    expect(nextDayMatching("2026-09-18", [1])).toBe("2026-09-21");
    expect(nextDayMatching("2026-09-18", [])).toBeNull();
  });
});

describe("buildOrderList", () => {
  const products = [
    product("1", "Poulet", "m", 4, 10, 2),
    product("2", "Pain", "m", 20, 15),
    product("3", "Merguez", "b", 2, 8, 5),
  ];

  it("peut ne retenir que les fournisseurs dont c'est le jour de commande", () => {
    const vendredi = buildOrderList(products, [METRO, BOUCHER], "2026-09-18", true);
    expect(vendredi).toHaveLength(1);
    expect(vendredi[0].supplier.name).toBe("Metro");
    expect(vendredi[0].nextDelivery).toBe("2026-09-21");
  });

  it("ne liste que les produits sous le seuil, arrondis au conditionnement", () => {
    const vendredi = buildOrderList(products, [METRO, BOUCHER], "2026-09-18", true);
    expect(vendredi[0].lines).toHaveLength(1);
    expect(vendredi[0].lines[0].product.name).toBe("Poulet");
    expect(vendredi[0].lines[0].missing).toBe(6);
    expect(vendredi[0].lines[0].toOrder).toBe(6);
    expect(vendredi[0].lines[0].packs).toBe(3);
  });

  it("liste par défaut tous les fournisseurs", () => {
    const tout = buildOrderList(products, [METRO, BOUCHER], "2026-09-18");
    expect(tout.find((o) => o.supplier.name === "Metro")?.isOrderDay).toBe(true);
    expect(tout.find((o) => o.supplier.name === "Boucherie")?.isOrderDay).toBe(false);
    expect(tout.map((o) => o.supplier.name)).toEqual(["Boucherie", "Metro"]);
    expect(tout[0].lines[0].toOrder).toBe(10); // 6 manquants -> 2 cartons de 5
  });

  it("regroupe les produits sans fournisseur", () => {
    const orphan = product("4", "Sel", null, 0, 3);
    const tout = buildOrderList([...products, orphan], [METRO, BOUCHER], "2026-09-18");
    const sans = tout.find((o) => o.supplier.name === "Sans fournisseur");
    expect(sans?.lines).toHaveLength(1);
  });

  it("inclut un produit pile au seuil, avec au moins un conditionnement", () => {
    const pile = product("6", "Huile", "m", 6, 6, 3);
    const zero = product("7", "Épices", "m", 0, 0);
    const vendredi = buildOrderList([pile, zero], [METRO], "2026-09-18");
    expect(vendredi[0].lines).toHaveLength(1);
    expect(vendredi[0].lines[0].toOrder).toBe(3);
    expect(vendredi[0].lines[0].packs).toBe(1);
  });

  it("ignore les produits désactivés", () => {
    const inactive = { ...product("5", "Ancien", "m", 0, 5), is_active: false };
    const vendredi = buildOrderList([...products, inactive], [METRO], "2026-09-18");
    expect(vendredi[0].lines.some((l) => l.product.name === "Ancien")).toBe(false);
  });
});

describe("safeDay", () => {
  it("accepte une date valide et rejette le reste", async () => {
    const { safeDay } = await import("./time");
    expect(safeDay("2026-09-14")).toBe("2026-09-14");
    expect(safeDay("nimportequoi", "2026-01-01")).toBe("2026-01-01");
    expect(safeDay("", "2026-01-01")).toBe("2026-01-01");
    expect(safeDay(undefined, "2026-01-01")).toBe("2026-01-01");
    expect(safeDay("2026-13-45", "2026-01-01")).toBe("2026-01-01");
  });
});

describe("dayInTimeZone", () => {
  it("donne la date vécue à Paris, pas celle du serveur en UTC", async () => {
    const { dayInTimeZone } = await import("./time");
    // 22h30 UTC le 15 septembre = 00h30 le 16 à Paris (heure d'été)
    expect(dayInTimeZone(new Date("2026-09-15T22:30:00Z"), "Europe/Paris")).toBe("2026-09-16");
    // 23h30 UTC le 15 janvier = 00h30 le 16 à Paris (heure d'hiver)
    expect(dayInTimeZone(new Date("2026-01-15T23:30:00Z"), "Europe/Paris")).toBe("2026-01-16");
    // en pleine journée, aucune différence
    expect(dayInTimeZone(new Date("2026-09-15T12:00:00Z"), "Europe/Paris")).toBe("2026-09-15");
    // juste avant minuit à Paris, on est encore la veille
    expect(dayInTimeZone(new Date("2026-09-15T21:59:00Z"), "Europe/Paris")).toBe("2026-09-15");
  });
});
