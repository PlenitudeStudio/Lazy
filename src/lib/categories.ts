import { Product } from "./types";

export type ProductCategory = {
  id: string;
  name: string;
  sort_order: number;
};

/**
 * Clé de comparaison : « Boissons », « boisson » et « BOISSONS » désignent la
 * même chose. On ignore la casse, les accents, la ponctuation et le pluriel.
 */
export function categoryKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .map((word) => (word.length > 3 && word.endsWith("s") ? word.slice(0, -1) : word))
    .join(" ");
}

/** Écriture retenue : espaces normalisés et première lettre en majuscule. */
export function cleanCategoryName(name: string): string {
  const trimmed = name.replace(/\s+/g, " ").trim();
  if (!trimmed) return "";
  return trimmed[0].toLocaleUpperCase("fr") + trimmed.slice(1);
}

export type CategoryUsage = { name: string; count: number; listed: boolean };

export type DuplicateGroup = {
  /** Écriture proposée : la plus utilisée, ou celle déjà dans la liste. */
  canonical: string;
  variants: CategoryUsage[];
};

export type CategoryAudit = {
  /** Toutes les catégories connues, listées ou seulement écrites sur des fiches. */
  usage: CategoryUsage[];
  /** Écrites sur des fiches produits mais absentes de la liste. */
  missing: string[];
  /** Groupes d'écritures qui désignent visiblement la même catégorie. */
  duplicates: DuplicateGroup[];
};

/**
 * Compare la liste des catégories et ce qui est réellement écrit sur les fiches
 * produits, pour repérer les oublis et les doublons d'écriture.
 */
export function auditCategories(
  products: Product[],
  categories: ProductCategory[],
): CategoryAudit {
  const counts = new Map<string, number>();
  for (const product of products) {
    const name = (product.category ?? "").trim();
    if (!name) continue;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }

  const listed = new Map(categories.map((category) => [category.name, category]));
  const names = new Set<string>([...counts.keys(), ...listed.keys()]);

  const usage: CategoryUsage[] = Array.from(names)
    .map((name) => ({
      name,
      count: counts.get(name) ?? 0,
      listed: listed.has(name),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));

  const missing = usage.filter((item) => !item.listed && item.count > 0).map((item) => item.name);

  const groups = new Map<string, CategoryUsage[]>();
  for (const item of usage) {
    const key = categoryKey(item.name);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }

  const duplicates: DuplicateGroup[] = [];
  for (const variants of groups.values()) {
    if (variants.length < 2) continue;
    const canonical = variants
      .slice()
      .sort(
        (a, b) =>
          Number(b.listed) - Number(a.listed) ||
          b.count - a.count ||
          a.name.localeCompare(b.name, "fr"),
      )[0].name;
    duplicates.push({
      canonical,
      variants: variants.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "fr")),
    });
  }
  duplicates.sort((a, b) => a.canonical.localeCompare(b.canonical, "fr"));

  return { usage, missing, duplicates };
}
