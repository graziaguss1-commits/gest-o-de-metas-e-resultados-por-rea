import { describe, expect, it } from "vitest";
import { faltaAgendar, type ItemParaAgendar } from "./faltaAgendar";

const HOJE = "2027-01-05";
const base = { impacto: 5, esforco: 5, priorityScore: 0, prazo: null };
const unica = (id: string, extra = {}): ItemParaAgendar => ({
  ...base, id, descricao: id, origem: "plano", frequencia: "unica", ...extra,
});
const ids = (itens: ItemParaAgendar[], com: string[] = []) =>
  faltaAgendar(itens, new Set(com), HOJE).map((i) => i.id);

describe("faltaAgendar", () => {
  it("tira o que já tem horário de hoje em diante", () => {
    expect(ids([unica("a"), unica("b")], ["a"])).toEqual(["b"]);
  });
  it("rotina completa nunca falta; rotina sem horário falta", () => {
    const rotina = { frequencia: "semanal", duracao_minutos: 30, dias_semana: [2] };
    expect(ids([
      unica("completa", { ...rotina, horario_preferencial: "09:00" }),
      unica("sem-hora", { ...rotina, horario_preferencial: null }),
    ])).toEqual(["sem-hora"]);
  });
  it("avulsa: sem data ou com data que já passou, falta", () => {
    const avulsa = (id: string, data_agendada: string | null): ItemParaAgendar => ({
      ...base, id, descricao: id, origem: "avulsa", data_agendada, hora_inicio: data_agendada ? "10:00" : null,
    });
    expect(ids([avulsa("sem", null), avulsa("passou", "2027-01-04"), avulsa("hoje", HOJE)])).toEqual(["passou", "sem"]);
  });
  it("prazo mais próximo primeiro, depois impacto alto com esforço baixo", () => {
    expect(ids([
      unica("fraca", { priorityScore: 1 }),
      unica("forte", { priorityScore: 9 }),
      unica("com-prazo", { prazo: "2027-01-10" }),
    ])).toEqual(["com-prazo", "forte", "fraca"]);
  });
});
