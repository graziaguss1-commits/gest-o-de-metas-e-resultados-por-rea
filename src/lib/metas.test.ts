import { describe, expect, it } from "vitest";
import {
  extrairAprendizadoFinalizacao,
  faixaAtingimento,
  formatProgresso,
  getMetricType,
  montarComentarioFinalizacao,
  percentualAtingido,
  progressoReal,
} from "./metas";

describe("medição de metas", () => {
  const meta = {
    valor_atual: 0,
    valor_alvo: 2,
    unidade: "mentorados",
    metric_type: "quantidade",
    is_inverse: false,
  };

  it("exibe 0 de 2 mentorados e 0% de progresso", () => {
    expect(formatProgresso(meta)).toBe("0 de 2 mentorados");
    expect(Math.round(progressoReal(meta.valor_atual, meta.valor_alvo, meta.is_inverse) * 100)).toBe(0);
  });

  it("formata metas financeiras com moeda", () => {
    expect(formatProgresso({ valor_atual: 0, valor_alvo: 1000, unidade: "R$", metric_type: "financeiro" }))
      .toContain("R$");
  });

  it("infere o tipo em metas antigas sem metric_type", () => {
    expect(getMetricType({ unidade: "R$" })).toBe("financeiro");
    expect(getMetricType({ unidade: "%" })).toBe("percentual");
    expect(getMetricType({ unidade: "leads" })).toBe("quantidade");
  });
});

describe("leitura simplificada das metas de 2027", () => {
  it("extrai a ação semanal da descrição", async () => {
    const { acaoSemanalDaMeta, ehMeta2027, proximoPassoDaMeta } = await import("./metas");
    expect(
      acaoSemanalDaMeta("Resultado do ano. Ação semanal sob seu controle: revisar indicadores toda semana."),
    ).toContain("Revisar indicadores");
    expect(acaoSemanalDaMeta("Só contexto, sem ação.")).toBeNull();
    expect(acaoSemanalDaMeta(null)).toBeNull();
    expect(ehMeta2027({ data_inicio: "2027-01-01" })).toBe(true);
    expect(ehMeta2027({ data_inicio: "2026-01-01" })).toBe(false);
    expect(
      proximoPassoDaMeta({ descricao: null, status: "verde", metric_type: "quantidade", unidade: "itens" }),
    ).toContain("Definir a ação semanal");
  });
});

describe("finalizar e ver resultado", () => {
  it("calcula o percentual atingido no fechamento", () => {
    expect(percentualAtingido(4439, 4739, false)).toBe(94);
    expect(percentualAtingido(2, 3, false)).toBe(67);
    expect(percentualAtingido(0, 15, false)).toBe(0);
    expect(percentualAtingido(600000, 600000, false)).toBe(100);
  });

  it("alvo zero não inventa percentual", () => {
    expect(percentualAtingido(0, 0, false)).toBeNull();
    expect(percentualAtingido(10, 0, false)).toBeNull();
  });

  it("meta inversa segue a mesma leitura da barra de progresso", () => {
    expect(percentualAtingido(0, 10, true)).toBe(100);
    expect(percentualAtingido(5, 10, true)).toBe(50);
    expect(percentualAtingido(10, 10, true)).toBe(0);
  });

  it("guarda e recupera o aprendizado do fechamento mais recente", () => {
    const comentarios = [
      { conteudo: "Comentário comum", created_at: "2026-12-01T10:00:00Z" },
      {
        conteudo: montarComentarioFinalizacao("Primeiro fechamento."),
        created_at: "2026-12-20T10:00:00Z",
      },
      {
        conteudo: montarComentarioFinalizacao("  Cobrar indicador toda semana.  "),
        created_at: "2026-12-28T10:00:00Z",
      },
    ];
    expect(extrairAprendizadoFinalizacao(comentarios)).toBe(
      "Cobrar indicador toda semana.",
    );
    expect(extrairAprendizadoFinalizacao([])).toBeNull();
  });
});

describe("faixaAtingimento", () => {
  it("classifica o fechamento sem tom de punição", () => {
    expect(faixaAtingimento(100)).toEqual({ faixa: "verde", rotulo: "Meta atingida" });
    expect(faixaAtingimento(93)).toEqual({ faixa: "verde", rotulo: "Perto da meta" });
    expect(faixaAtingimento(67)).toEqual({ faixa: "ambar", rotulo: "Meio caminho" });
    expect(faixaAtingimento(17)).toEqual({ faixa: "vermelho", rotulo: "Começo do caminho" });
    expect(faixaAtingimento(null)).toEqual({ faixa: "neutro", rotulo: "Sem percentual" });
  });
});
