import { describe, expect, it } from "vitest";
import { contagemTarefas, filtrarPlanosDaMeta } from "./planosMeta";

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
