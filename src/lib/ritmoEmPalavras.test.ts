import { describe, expect, it } from "vitest";
import { ritmoEmPalavras } from "@/lib/metas";

describe("ritmoEmPalavras", () => {
  it("usa linguagem clara, sem ponto percentual", () => {
    expect(ritmoEmPalavras(-80)).toBe("bem atrás do ritmo");
    expect(ritmoEmPalavras(-12)).toBe("precisa acelerar");
    expect(ritmoEmPalavras(12)).toBe("à frente do ritmo");
  });

  it("trata oscilação pequena como ritmo normal", () => {
    expect(ritmoEmPalavras(0)).toBe("no ritmo");
    expect(ritmoEmPalavras(4)).toBe("no ritmo");
    expect(ritmoEmPalavras(-4)).toBe("no ritmo");
  });

  it("separa acelerar de bem atrás do ritmo", () => {
    expect(ritmoEmPalavras(-5)).toBe("precisa acelerar");
    expect(ritmoEmPalavras(-20)).toBe("precisa acelerar");
    expect(ritmoEmPalavras(-21)).toBe("bem atrás do ritmo");
  });

  it("meta que ainda não começou não aparece como atraso", () => {
    expect(ritmoEmPalavras(-80, { progresso: 0, esperado: 0 })).toBe(
      "começando agora",
    );
    expect(ritmoEmPalavras(-3, { progresso: 0.02, esperado: 0.05 })).toBe(
      "começando agora",
    );
  });

  it("perto do alvo e meta atingida ganham da leitura de calendário", () => {
    expect(ritmoEmPalavras(-30, { progresso: 0.85, esperado: 1 })).toBe(
      "perto da meta",
    );
    expect(ritmoEmPalavras(-10, { progresso: 1, esperado: 1 })).toBe(
      "meta atingida",
    );
  });
});
