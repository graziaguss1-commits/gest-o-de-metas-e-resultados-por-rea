import { describe, expect, it } from "vitest";
import {
  ehPrioridadeMaxima,
  ehUrgente,
  impactoPorImportancia,
  ordenarImpactoEsforco,
  ordenarUrgentes,
  quadranteImpactoEsforco,
  prazoEmPalavras,
  quadranteEisenhower,
} from "./urgentes";

const hoje = new Date(2027, 0, 10, 12);

describe("urgentes fora da meta", () => {
  it("mostra prazo em palavras", () => {
    expect(prazoEmPalavras("2027-01-09", hoje).estado).toBe("atrasado");
    expect(prazoEmPalavras("2027-01-10", hoje).texto).toBe("hoje");
    expect(prazoEmPalavras("2027-01-11", hoje).texto).toBe("amanhã");
    expect(prazoEmPalavras(null, hoje).texto).toBe("sem prazo");
  });

  it("ordena por prazo e deixa concluídos no fim", () => {
    const itens = [
      { prazo: null, concluida: false, created_at: "2027-01-10" },
      { prazo: "2027-01-12", concluida: false, created_at: "2027-01-09" },
      { prazo: "2027-01-10", concluida: true, created_at: "2027-01-10" },
      { prazo: "2027-01-10", concluida: false, created_at: "2027-01-08" },
    ];
    expect(ordenarUrgentes(itens).map((i) => i.prazo)).toEqual([
      "2027-01-10",
      "2027-01-12",
      null,
      "2027-01-10",
    ]);
  });

  it("classifica os quatro quadrantes de Eisenhower", () => {
    expect(quadranteEisenhower({ prazo: "2027-01-10", impacto: 8 }, hoje).label).toBe(
      "Fazer agora",
    );
    expect(quadranteEisenhower({ prazo: "2027-01-20", impacto: 8 }, hoje).label).toBe(
      "Agendar",
    );
    expect(quadranteEisenhower({ prazo: "2027-01-11", impacto: 3 }, hoje).label).toBe(
      "Delegar",
    );
    expect(quadranteEisenhower({ prazo: "2027-01-20", impacto: 3 }, hoje).label).toBe(
      "Eliminar ou reavaliar",
    );
  });

  it("sem prazo não é urgente até ganhar prazo", () => {
    expect(ehUrgente(null, hoje)).toBe(false);
    expect(ehUrgente("2027-01-09", hoje)).toBe(true);
    expect(quadranteEisenhower({ prazo: null, impacto: 8 }, hoje).label).toBe("Agendar");
    expect(quadranteEisenhower({ prazo: null, impacto: 3 }, hoje).label).toBe(
      "Eliminar ou reavaliar",
    );
  });

  it("grava importância como impacto compatível", () => {
    expect(impactoPorImportancia(true)).toBeGreaterThanOrEqual(6);
    expect(impactoPorImportancia(false)).toBeLessThan(6);
  });

  it("prioriza alto impacto e baixo esforço sem esconder atrasado", () => {
    const itens = [
      { nome: "futuro comum", prazo: "2027-01-12", concluida: false, created_at: "2027-01-09", impacto: 3, esforco: 8 },
      { nome: "prioridade maxima", prazo: "2027-01-20", concluida: false, created_at: "2027-01-08", impacto: 9, esforco: 2 },
      { nome: "atrasado comum", prazo: "2027-01-09", concluida: false, created_at: "2027-01-07", impacto: 3, esforco: 8 },
      { nome: "atrasado prioridade", prazo: "2027-01-09", concluida: false, created_at: "2027-01-06", impacto: 8, esforco: 1 },
    ];
    expect(ordenarUrgentes(itens, hoje).map((i) => i.nome)).toEqual([
      "atrasado prioridade",
      "atrasado comum",
      "prioridade maxima",
      "futuro comum",
    ]);
  });

  it("classifica impacto x esforço e ordena o quadrante prioritário", () => {
    expect(ehPrioridadeMaxima({ impacto: 9, esforco: 2 })).toBe(true);
    expect(quadranteImpactoEsforco({ impacto: 9, esforco: 2 }).label).toBe("Fazer primeiro");
    expect(quadranteImpactoEsforco({ impacto: 9, esforco: 8 }).label).toBe("Planejar");
    expect(quadranteImpactoEsforco({ impacto: 3, esforco: 2 }).label).toBe("Encaixar");
    expect(quadranteImpactoEsforco({ impacto: 3, esforco: 8 }).label).toBe("Reavaliar");
    const itens = [
      { nome: "impacto 7 esforco 1", prazo: null, concluida: false, created_at: "2027-01-10", impacto: 7, esforco: 1 },
      { nome: "impacto 10 esforco 5", prazo: null, concluida: false, created_at: "2027-01-09", impacto: 10, esforco: 5 },
      { nome: "impacto 10 esforco 2", prazo: null, concluida: false, created_at: "2027-01-08", impacto: 10, esforco: 2 },
    ];
    expect(ordenarImpactoEsforco(itens).map((i) => i.nome)).toEqual([
      "impacto 10 esforco 2",
      "impacto 10 esforco 5",
      "impacto 7 esforco 1",
    ]);
  });
});
