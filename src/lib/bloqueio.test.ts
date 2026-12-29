import { describe, expect, it } from "vitest";
import { AREA_BLOQUEIO, ehBloqueio, primeirasDatas } from "./bloqueio";

describe("bloqueio", () => {
  it("reconhece só a área de bloqueio", () => {
    expect(ehBloqueio({ area: AREA_BLOQUEIO })).toBe(true);
    expect(ehBloqueio({ area: "Clínica" })).toBe(false);
    expect(ehBloqueio({ area: null })).toBe(false);
  });
  it("acha a primeira data de cada dia, incluindo o próprio dia", () => {
    // 2027-01-06 é quarta.
    expect(primeirasDatas("2027-01-06", [1, 3, 7])).toEqual([
      "2027-01-06",
      "2027-01-10",
      "2027-01-11",
    ]);
  });
});
