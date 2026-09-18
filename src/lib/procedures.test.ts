import { describe, expect, it } from "vitest";
import { buildSections, DEFAULT_SECTIONS, Procedure, sectionKey } from "./procedures";

function stored(section: string, content: string, title = "Titre", domain: "cuisine" | "service" = "cuisine"): Procedure {
  return {
    id: section,
    domain,
    section,
    title,
    content,
    sort_order: 0,
    updated_at: "2026-09-18T10:00:00.000Z",
    updated_by: "Administrateur",
  };
}

describe("DEFAULT_SECTIONS", () => {
  it("suit le déroulé de la journée en cuisine", () => {
    expect(DEFAULT_SECTIONS.cuisine.map((s) => s.title)).toEqual([
      "Ouverture matin",
      "Fermeture après-midi",
      "Ouverture après-midi",
      "Service",
      "Fermeture",
    ]);
  });

  it("suit le déroulé de la journée en salle", () => {
    expect(DEFAULT_SECTIONS.service.map((s) => s.title)).toEqual([
      "Ouverture matin",
      "Fermeture après-midi",
      "Ouverture soir",
      "Fermeture soir",
    ]);
  });
});

describe("buildSections", () => {
  it("affiche toutes les sections même sans contenu", () => {
    const sections = buildSections("cuisine", []);
    expect(sections).toHaveLength(5);
    expect(sections.every((s) => s.content === "")).toBe(true);
    expect(sections.every((s) => s.custom === false)).toBe(true);
  });

  it("reprend le contenu enregistré", () => {
    const sections = buildSections("cuisine", [stored("service", "Nettoyer la plancha")]);
    const service = sections.find((s) => s.section === "service")!;
    expect(service.content).toBe("Nettoyer la plancha");
    expect(service.updated_by).toBe("Administrateur");
  });

  it("ignore les sections de l'autre domaine", () => {
    const sections = buildSections("cuisine", [
      stored("ouverture_soir", "Texte salle", "Ouverture soir", "service"),
    ]);
    expect(sections.some((s) => s.section === "ouverture_soir")).toBe(false);
  });

  it("ajoute les sections créées par l'administrateur, après les autres", () => {
    const sections = buildSections("cuisine", [
      stored("reception_livraison", "Contrôler les DLC", "Réception livraison"),
    ]);
    expect(sections).toHaveLength(6);
    expect(sections[5].title).toBe("Réception livraison");
    expect(sections[5].custom).toBe(true);
  });

  it("garde l'ordre de la journée quel que soit l'ordre d'enregistrement", () => {
    const sections = buildSections("service", [
      stored("fermeture_soir", "B", "Fermeture soir", "service"),
      stored("ouverture_matin", "A", "Ouverture matin", "service"),
    ]);
    expect(sections.map((s) => s.section)).toEqual([
      "ouverture_matin",
      "fermeture_apres_midi",
      "ouverture_soir",
      "fermeture_soir",
    ]);
  });
});

describe("sectionKey", () => {
  it("fabrique une clé technique lisible", () => {
    expect(sectionKey("Réception livraison")).toBe("reception_livraison");
    expect(sectionKey("Nettoyage  hebdomadaire !")).toBe("nettoyage_hebdomadaire");
    expect(sectionKey("  ")).toBe("");
  });
});
