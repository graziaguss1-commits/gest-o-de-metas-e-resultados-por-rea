import { describe, expect, it } from "vitest";
import {
  gruposDePlanos,
  contagemTarefas,
  filtrarPlanosDaMeta,
  planosVisiveis,
  rotuloMarcarRealizado,
} from "./planosMeta";

const planos = [
  { id: "p1", meta_id: "meta-a", tarefas: [{ concluida: true }, { concluida: false }] },
  { id: "p2", meta_id: "meta-b", tarefas: [{ concluida: true }] },
  { id: "p3", meta_id: "meta-a", tarefas: [] },
  { id: "p4", meta_id: null, tarefas: [{ concluida: false }] },
];

describe("filtrarPlanosDaMeta", () => {
  it("devolve só os planos da meta pedida", () => {
    expect(filtrarPlanosDaMeta(planos, "meta-a").map((p) => p.id)).toEqual(["p1", "p3"]);
  });

  it("sem meta devolve todos", () => {
    expect(filtrarPlanosDaMeta(planos, null)).toHaveLength(4);
    expect(filtrarPlanosDaMeta(planos, undefined)).toHaveLength(4);
  });

  it("meta sem planos devolve lista vazia", () => {
    expect(filtrarPlanosDaMeta(planos, "meta-2027")).toEqual([]);
  });
});

describe("contagemTarefas", () => {
  it("conta concluídas e total", () => {
    expect(contagemTarefas(filtrarPlanosDaMeta(planos, "meta-a"))).toEqual({
      concluidas: 1,
      total: 2,
    });
  });

  it("sem planos conta zero", () => {
    expect(contagemTarefas([])).toEqual({ concluidas: 0, total: 0 });
  });
});

describe("planosVisiveis", () => {
  const comArquivada = [
    ...planos,
    {
      id: "p5",
      meta_id: "meta-antiga",
      meta: { arquivada_em: "2026-12-28T19:00:00.000Z" },
      tarefas: [{ concluida: false }],
    },
  ];

  it("lista geral esconde plano de meta arquivada", () => {
    expect(planosVisiveis(comArquivada, null).map((p) => p.id)).not.toContain("p5");
  });

  it("filtro pela meta arquivada mostra as tarefas guardadas", () => {
    expect(planosVisiveis(comArquivada, "meta-antiga").map((p) => p.id)).toEqual(["p5"]);
  });
});

describe("rotuloMarcarRealizado", () => {
  it("meta do período de 1 usa Marcar realizado", () => {
    expect(rotuloMarcarRealizado(1)).toBe("Marcar realizado");
    expect(rotuloMarcarRealizado(null)).toBe("Marcar realizado");
  });

  it("meta do período maior que 1 deixa claro que soma 1", () => {
    expect(rotuloMarcarRealizado(4)).toBe("Marcar +1 realizado");
  });
});

describe("gruposDePlanos", () => {
  const plano = (titulo: string, area?: string) => ({ titulo, meta: area ? { area } : null });
  it("junta as áreas pessoais, ordena e não perde plano sem meta", () => {
    const grupos = gruposDePlanos([
      plano("Saúde", "Saúde"),
      plano("B", "Clínica"),
      plano("A", "Clínica"),
      plano("Solto"),
      plano("Emocional", "Emocional"),
    ]);
    expect(grupos.map((g) => [g.nome, g.planos.map((p) => p.titulo)])).toEqual([
      ["Clínica", ["A", "B"]],
      ["Vida pessoal", ["Emocional", "Saúde"]],
      ["Sem meta", ["Solto"]],
    ]);
  });
});
