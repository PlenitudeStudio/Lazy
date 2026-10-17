import { Product, Supplier } from "./types";
import { addDays, isoWeekday } from "./time";

export type OrderLine = {
  product: Product;
  quantity: number;
  /** Manque à couvrir avant la prochaine livraison, en unité de suivi. */
  missing: number;
  /** Quantité à commander, arrondie au conditionnement. */
  toOrder: number;
  packs: number;
};

export type SupplierOrder = {
  supplier: Supplier;
  /** Le jour choisi est un jour de commande de ce fournisseur. */
  isOrderDay: boolean;
  /** Prochaine date de livraison attendue, si le fournisseur en a déclaré. */
  nextDelivery: string | null;
  lines: OrderLine[];
};

/**
 * Un produit est « à commander » dès que son stock atteint ou passe sous son
 * seuil. Un seuil à 0 ne déclenche rien tant que le stock n'est pas négatif.
 */
export function isLow(product: Pick<Product, "quantity" | "min_quantity">): boolean {
  if (product.min_quantity <= 0) return product.quantity < product.min_quantity;
  return product.quantity <= product.min_quantity;
}

/** Arrondi au conditionnement supérieur (carton, colis...). */
export function roundToPack(missing: number, packSize: number): { packs: number; toOrder: number } {
  if (missing <= 0) return { packs: 0, toOrder: 0 };
  const size = packSize > 0 ? packSize : 1;
  const packs = Math.ceil(round2(missing) / size);
  return { packs, toOrder: round2(packs * size) };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Prochaine date (strictement après `from`) tombant un des jours donnés. */
export function nextDayMatching(from: string, weekdays: number[]): string | null {
  if (weekdays.length === 0) return null;
  for (let i = 1; i <= 14; i++) {
    const day = addDays(from, i);
    if (weekdays.includes(isoWeekday(day))) return day;
  }
  return null;
}

/**
 * Construit la liste des produits à commander.
 * `day` = jour où l'on passe la commande. Par défaut tous les fournisseurs
 * ayant un produit à commander sont listés ; `onlyOrderDay` restreint aux
 * fournisseurs dont c'est le jour de commande.
 */
export function buildOrderList(
  products: Product[],
  suppliers: Supplier[],
  day: string,
  onlyOrderDay = false,
): SupplierOrder[] {
  const weekday = isoWeekday(day);
  const orders: SupplierOrder[] = [];

  const active = suppliers.filter((s) => s.is_active);
  const groups: { supplier: Supplier | null; items: Product[] }[] = active.map((supplier) => ({
    supplier,
    items: products.filter((p) => p.is_active && p.supplier_id === supplier.id),
  }));
  const orphans = products.filter(
    (p) => p.is_active && (!p.supplier_id || !active.some((s) => s.id === p.supplier_id)),
  );
  if (orphans.length > 0) groups.push({ supplier: null, items: orphans });

  for (const group of groups) {
    const supplier = group.supplier;
    if (supplier && onlyOrderDay && !supplier.order_days.includes(weekday)) continue;

    const lines: OrderLine[] = [];
    for (const product of group.items) {
      if (!isLow(product)) continue;
      const missing = round2(product.min_quantity - product.quantity);
      // pile au seuil : on commande au moins un conditionnement
      const { packs, toOrder } = roundToPack(
        Math.max(missing, product.pack_size > 0 ? product.pack_size : 1),
        product.pack_size,
      );
      lines.push({ product, quantity: product.quantity, missing, toOrder, packs });
    }
    if (lines.length === 0) continue;

    lines.sort((a, b) => a.product.name.localeCompare(b.product.name, "fr"));
    orders.push({
      supplier:
        supplier ??
        ({
          id: "sans-fournisseur",
          name: "Sans fournisseur",
          contact_name: null,
          email: null,
          phone: null,
          order_days: [],
          delivery_days: [],
          note: null,
          is_active: true,
        } as Supplier),
      isOrderDay: supplier ? supplier.order_days.includes(weekday) : false,
      nextDelivery: supplier ? nextDayMatching(day, supplier.delivery_days) : null,
      lines,
    });
  }

  orders.sort((a, b) => a.supplier.name.localeCompare(b.supplier.name, "fr"));
  return orders;
}

/** Rend la commande sous forme de texte, prêt à copier ou à envoyer. */
export function orderToText(order: SupplierOrder, day: string): string {
  const lines = order.lines.map((line) => {
    const pack =
      line.product.pack_size > 1
        ? ` (${line.packs} ${line.product.pack_label}${line.packs > 1 ? "s" : ""})`
        : "";
    return `- ${line.product.name} : ${line.toOrder} ${line.product.unit}${pack}`;
  });
  const header = `Commande ${order.supplier.name} — ${day}`;
  const delivery = order.nextDelivery ? `\nLivraison souhaitée : ${order.nextDelivery}` : "";
  return `${header}${delivery}\n\n${lines.join("\n")}`;
}
