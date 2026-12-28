import { describe, expect, it } from "vitest";
import {
  montarDescricaoMeta,
  ordenarFilaSemana,
  proximoAjusteRevisao,
  separarDescricaoMeta,
} from "./fase2";

describe("ordenarFilaSemana", () => {
  it("coloca alto impacto e baixo esforço primeiro", () => {
    const fila = ordenarFilaSemana([
      { id: "a", descricao: "Pesada", impacto: 9, esforco: 9 },
      { id: "b", descricao: "Leve e forte", impacto: 8, esforco: 3 },
      { id: "c", descricao: "Fraca", impacto: 2, esforco: 2 },
    ]);
    expect(fila.map((i) => i.id)).toEqual(["b", "a", "c"]);
  });

  it("mantém a ordem original no empate", () => {
    const fila = ordenarFilaSemana([
      { id: "a", descricao: "Um", impacto: 5, esforco: 5 },
      { id: "b", descricao: "Dois", impacto: 5, esforco: 5 },
    ]);
    expect(fila.map((i) => i.id)).toEqual(["a", "b"]);
  });
});

describe("proximoAjusteRevisao", () => {
  it("prioriza execução quebrada", () => {
    expect(
      proximoAjusteRevisao({
        cumprimentoPct: 30,
        perdidos: 5,
        metasComMovimento: 2,
        rotinaMaisFraca: "Prospecção",
      }),
    ).toContain("Prospecção");
  });

  it("pede lançamento quando nada andou", () => {
    expect(
      proximoAjusteRevisao({
        cumprimentoPct: 90,
        perdidos: 0,
        metasComMovimento: 0,
        rotinaMaisFraca: null,
      }),
    ).toContain("Lançar o resultado");
  });

  it("mantém o ritmo quando a semana sustenta", () => {
    expect(
      proximoAjusteRevisao({
        cumprimentoPct: 90,
        perdidos: 0,
        metasComMovimento: 3,
        rotinaMaisFraca: null,
      }),
    ).toContain("Manter");
  });
});

describe("descricao da meta em 4 perguntas", () => {
  it("monta e separa sem duplicar a ação semanal", () => {
    const descricao = montarDescricaoMeta("Iniciar 10 conversas", "Contexto livre");
    expect(descricao).toContain("Ação semanal sob meu controle: Iniciar 10 conversas");
    expect(separarDescricaoMeta(descricao)).toEqual({
      acaoSemanal: "Iniciar 10 conversas",
      contexto: "Contexto livre",
    });
  });

  it("descrição antiga sem marcador vira contexto", () => {
    expect(separarDescricaoMeta("Texto antigo")).toEqual({
      acaoSemanal: "",
      contexto: "Texto antigo",
    });
  });
});
