import { describe, expect, it } from "vitest";
import { ordenarUrgentes, prazoEmPalavras } from "./urgentes";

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
});
