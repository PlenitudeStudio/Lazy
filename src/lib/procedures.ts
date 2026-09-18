export type ProcedureDomain = "cuisine" | "service";

export type Procedure = {
  id: string;
  domain: ProcedureDomain;
  section: string;
  title: string;
  content: string | null;
  sort_order: number;
  updated_at: string;
  updated_by: string | null;
};

export const DOMAIN_LABEL: Record<ProcedureDomain, string> = {
  cuisine: "Procédures cuisine",
  service: "Procédures service",
};

/** Sections attendues dans chaque domaine, dans l'ordre de la journée. */
export const DEFAULT_SECTIONS: Record<ProcedureDomain, { section: string; title: string }[]> = {
  cuisine: [
    { section: "ouverture_matin", title: "Ouverture matin" },
    { section: "fermeture_apres_midi", title: "Fermeture après-midi" },
    { section: "ouverture_apres_midi", title: "Ouverture après-midi" },
    { section: "service", title: "Service" },
    { section: "fermeture", title: "Fermeture" },
  ],
  service: [
    { section: "ouverture_matin", title: "Ouverture matin" },
    { section: "fermeture_apres_midi", title: "Fermeture après-midi" },
    { section: "ouverture_soir", title: "Ouverture soir" },
    { section: "fermeture_soir", title: "Fermeture soir" },
  ],
};

export type ProcedureSection = {
  section: string;
  title: string;
  content: string;
  /** Une section ajoutée par l'administrateur peut être supprimée. */
  custom: boolean;
  updated_at: string | null;
  updated_by: string | null;
};

/**
 * Assemble les sections à afficher : celles prévues par défaut, complétées de
 * celles ajoutées par l'administrateur. Une section jamais renseignée apparaît
 * quand même, vide, pour que l'on sache qu'il reste à l'écrire.
 */
export function buildSections(
  domain: ProcedureDomain,
  stored: Procedure[],
): ProcedureSection[] {
  const own = stored.filter((item) => item.domain === domain);
  const defaults = DEFAULT_SECTIONS[domain];
  const byKey = new Map(own.map((item) => [item.section, item]));

  const sections: ProcedureSection[] = defaults.map((entry) => {
    const found = byKey.get(entry.section);
    return {
      section: entry.section,
      title: found?.title || entry.title,
      content: found?.content ?? "",
      custom: false,
      updated_at: found?.updated_at ?? null,
      updated_by: found?.updated_by ?? null,
    };
  });

  const extras = own
    .filter((item) => !defaults.some((entry) => entry.section === item.section))
    .sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title, "fr"))
    .map((item) => ({
      section: item.section,
      title: item.title,
      content: item.content ?? "",
      custom: true,
      updated_at: item.updated_at,
      updated_by: item.updated_by,
    }));

  return [...sections, ...extras];
}

/** Clé technique dérivée d'un titre libre. */
export function sectionKey(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}
