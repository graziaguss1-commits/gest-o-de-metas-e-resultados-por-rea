import { describe, expect, it } from "vitest";
import { chaveMotivo, exigeTexto, MOTIVOS, referenciaBloco, resumoNaoExecutados, resumoPlanejadosSemana, type MotivoId } from "./motivos";

const agora = new Date(2026, 9, 12, 12, 0);
const b = (id: string, p: Record<string, unknown> = {}) => ({
  id, origemId: id, data: "2026-10-12", inicio: "09:00", fim: "10:00", tipo: "plano" as const, ...p,
});

describe("motivos de blocos não executados", () => {
  it("usa a mesma referência da função de WhatsApp para as três origens", () => {
    expect(referenciaBloco(b("x"))).toBe("ag:x");
    expect(referenciaBloco(b("y", { tipo: "avulsa" }))).toBe("av:y");
    expect(referenciaBloco(b("s@2026-10-05", { tipo: "compromisso" }))).toBe("cp:s@2026-10-05");
    expect(referenciaBloco(b("u", { tipo: "compromisso" }))).toBe("cp:u@2026-10-12");
    expect(referenciaBloco(b("g", { tipo: "google" }))).toBeNull();
  });

  it("conta só blocos passados não feitos, sem Google, ordenando motivos por frequência", () => {
    const motivos = new Map<string, MotivoId>([
      [chaveMotivo("ag:1", "2026-10-12"), "adiei"],
      [chaveMotivo("ag:2", "2026-10-12"), "cansaco"],
      [chaveMotivo("ag:3", "2026-10-12"), "cansaco"],
    ]);
    const r = resumoNaoExecutados([
      b("1"), b("2"), b("3"), b("4"),
      b("5", { concluido: true }),
      b("6", { inicio: "15:00", fim: "16:00" }),
      b("g", { tipo: "google" }),
    ], motivos, agora);
    expect(r.total).toBe(4);
    expect(r.semMotivo).toBe(1);
    expect(r.porMotivo.map((m) => [m.motivo, m.total])).toEqual([["cansaco", 2], ["adiei", 1]]);
  });
});

describe("motivo Outro", () => {
  it("está na lista de motivos oferecidos", () => {
    expect(MOTIVOS.some((m) => m.id === "outro")).toBe(true);
  });

  it("é o único que exige texto escrito", () => {
    const comTexto = MOTIVOS.filter((m) => exigeTexto(m.id)).map((m) => m.id);
    expect(comTexto).toEqual(["outro"]);
  });
});

describe("blocos planejados da semana passada", () => {
  const bloco = (id: string, tarefaId: string, p: Record<string, unknown> = {}) => ({
    id, origemId: id, tarefaId, titulo: `Tarefa ${tarefaId}`, data: "2026-10-12",
    inicio: "09:00", fim: "10:00", tipo: "plano" as const, ...p,
  });

  it("conta só blocos das ações escolhidas no planejamento, com percentual", () => {
    const motivos = new Map<string, MotivoId>([[chaveMotivo("ag:2", "2026-10-12"), "cansaco"]]);
    const r = resumoPlanejadosSemana([
      bloco("1", "a", { concluido: true }),
      bloco("2", "a"),
      bloco("3", "b"),
      // rotina e compromisso fora do planejamento não viram falta
      { id: "c", origemId: "c", titulo: "Fixo", data: "2026-10-12", inicio: "09:00", fim: "10:00", tipo: "compromisso" as const },
      bloco("4", "a", { inicio: "15:00", fim: "16:00" }),
    ], motivos, agora, ["a"]);
    expect(r.planejados).toBe(2);
    expect(r.executados).toBe(1);
    expect(r.percentual).toBe(50);
    expect(r.porMotivo.map((m) => m.motivo)).toEqual(["cansaco"]);
    expect(r.ajuste).toContain("manhã");
  });

  it("sem planejamento salvo, não inventa número", () => {
    const r = resumoPlanejadosSemana([bloco("1", "a")], new Map(), agora, null);
    expect(r.temPlanejamento).toBe(false);
    expect(r.planejados).toBe(0);
    expect(r.percentual).toBeNull();
    expect(r.ajuste).toBeNull();
  });

  it("sem motivo registrado, ajuste vem do bloco mais perdido e sem barra de sem motivo", () => {
    const r = resumoPlanejadosSemana([bloco("1", "a"), bloco("2", "a")], new Map(), agora, ["a"]);
    expect(r.porMotivo).toEqual([]);
    expect(r.blocoMaisPerdido).toEqual({ titulo: "Tarefa a", total: 2 });
    expect(r.ajuste).toContain("Tarefa a");
  });

  it("lista do que ficou para trás só traz planejado, com nome real e motivo só quando registrado", () => {
    const motivos = new Map<string, MotivoId>([[chaveMotivo("ag:2", "2026-10-12"), "paciente"]]);
    const r = resumoPlanejadosSemana([
      bloco("1", "a", { titulo: "Prospecção" }),
      bloco("2", "a", { titulo: "Prospecção", inicio: "08:00", fim: "08:30" }),
      bloco("3", "b", { titulo: "Rotina fora do planejamento" }),
      { id: "c", origemId: "c", titulo: "Fixo", data: "2026-10-12", inicio: "07:50", fim: "08:00", tipo: "compromisso" as const },
    ], motivos, agora, ["a"]);
    expect(r.ficaramParaTras.map((i) => [i.titulo, i.motivoLabel])).toEqual([
      ["Prospecção", "Paciente"],
      ["Prospecção", null],
    ]);
    expect(r.restantesParaTras).toBe(0);
  });

  it("limita a lista aos mais relevantes e conta o restante", () => {
    const blocos = Array.from({ length: 8 }, (_, i) =>
      bloco(String(i + 1), "a", { titulo: "Plano de ação", detalhe: "Rotina da Mentoria" }),
    );
    const r = resumoPlanejadosSemana(blocos, new Map(), agora, ["a"]);
    expect(r.naoExecutados).toBe(8);
    expect(r.ficaramParaTras).toHaveLength(5);
    expect(r.restantesParaTras).toBe(3);
    expect(r.ficaramParaTras.every((i) => i.titulo === "Rotina da Mentoria")).toBe(true);
  });
});
