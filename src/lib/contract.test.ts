import { describe, expect, it } from "vitest";
import { canAccess, contractDaysInWeek, inContract, weekContractHours } from "./contract";

const base = { contract_hours: 35, is_active: true, contract_start: null, contract_end: null };

describe("contrat", () => {
  it("sans dates, le salarié est toujours sous contrat", () => {
    expect(inContract(base, "2026-10-19")).toBe(true);
    expect(weekContractHours(base, "2026-10-19")).toBe(35);
  });

  it("respecte la date de début et la date de fin (incluses)", () => {
    const e = { ...base, contract_start: "2026-10-21", contract_end: "2026-10-23" };
    expect(inContract(e, "2026-10-20")).toBe(false);
    expect(inContract(e, "2026-10-21")).toBe(true);
    expect(inContract(e, "2026-10-23")).toBe(true);
    expect(inContract(e, "2026-10-24")).toBe(false);
    expect(contractDaysInWeek(e, "2026-10-19")).toBe(3);
  });

  it("proratise les heures d'une semaine incomplète", () => {
    const e = { ...base, contract_end: "2026-10-22" }; // lundi → jeudi = 4 jours
    expect(weekContractHours(e, "2026-10-19")).toBe(20);
    expect(weekContractHours(e, "2026-10-26")).toBe(0);
  });

  it("coupe l'accès le lendemain de la fin de contrat", () => {
    const e = { ...base, contract_end: "2026-10-22" };
    expect(canAccess(e, "2026-10-22")).toBe(true);
    expect(canAccess(e, "2026-10-23")).toBe(false);
    expect(canAccess({ ...base, is_active: false }, "2026-10-22")).toBe(false);
    // contrat pas encore commencé : accès possible pour déclarer ses dispos
    expect(canAccess({ ...base, contract_start: "2026-11-02" }, "2026-10-22")).toBe(true);
  });
});
