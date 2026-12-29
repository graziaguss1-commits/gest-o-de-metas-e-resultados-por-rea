import { describe, expect, it } from "vitest";
import {
  avisoDeExcesso,
  blocosDoDia,
  choquesDoDia,
  distribuirColunas,
  nomeDoBloco,
  textoDoChoque,
} from "./blocosCalendario";

const t = (titulo: string, inicio: string, fim: string, plano = "Plano") => ({
  titulo, inicio, fim, plano, tipo: "plano" as const,
});

describe("blocosDoDia", () => {
  it("junta as tarefas da mesma hora em um bloco com nome", () => {
    const blocos = blocosDoDia([
      t("Orçamentos abertos: conferir", "09:00", "09:10"),
      t("Pagamentos pendentes: conferir e cobrar", "09:00", "09:10"),
      t("Enviar vídeo para leads quentes", "09:20", "09:30"),
      t("Iniciar 10 conversas", "10:00", "11:00"),
    ]);
    expect(blocos.map((b) => [b.titulo, b.inicio, b.fim, b.itens.length])).toEqual([
      ["Comercial", "09:00", "09:30", 3],
      ["Prospecção", "10:00", "11:00", 1],
    ]);
  });

  it("tarefa que invade a hora seguinte puxa a seguinte para o bloco", () => {
    const blocos = blocosDoDia([
      t("Avançar 1 entrega", "15:00", "17:00"),
      t("Beber água", "16:00", "16:05"),
      t("Check-in", "17:00", "17:05"),
    ]);
    expect(blocos.map((b) => b.itens.length)).toEqual([2, 1]);
    expect(blocos[0].fim).toBe("17:00");
  });

  it("blocos nunca começam tão perto que um cubra o outro", () => {
    const blocos = blocosDoDia([t("A", "17:50", "17:55"), t("B", "18:00", "18:05")]);
    expect(blocos).toHaveLength(1);
  });

  it("sobra de 5 minutos não emenda a noite inteira num bloco só", () => {
    const blocos = blocosDoDia([
      t("Abraço", "19:00", "19:05"),
      t("Assistir aula da Carol", "19:00", "20:00"),
      t("Assistir aula da Letícia", "20:00", "21:00"),
      t("Ritual da noite", "21:00", "21:15"),
    ]);
    expect(blocos.map((b) => [b.titulo, b.inicio, b.fim])).toEqual([
      ["Estudo", "19:00", "20:00"],
      ["Estudo", "20:00", "21:00"],
      ["Noite", "21:00", "21:15"],
    ]);
  });

  it("não perde nem repete tarefa", () => {
    const tarefas = Array.from({ length: 30 }, (_, i) =>
      t(`T${i}`, `${String(6 + (i % 15)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`, `${String(6 + (i % 15)).padStart(2, "0")}:${i % 2 ? "45" : "20"}`),
    );
    const nomes = blocosDoDia(tarefas).flatMap((b) => b.itens.map((i) => i.titulo));
    expect(nomes.sort()).toEqual(tarefas.map((x) => x.titulo).sort());
  });

  it("dia vazio não tem bloco", () => expect(blocosDoDia([])).toEqual([]));
});

describe("nomeDoBloco", () => {
  it("almoço dá nome mesmo ao lado de tarefa mais longa", () => {
    expect(nomeDoBloco([t("Almoço", "12:00", "12:30"), t("Claude e sistema", "12:30", "13:00")], "12:00", "13:00")).toBe("Almoço");
  });
  it("o ritual muda de nome conforme o horário", () => {
    const par = (h: string) => [t("Ritual", h, h), t("Beber água", h, h)];
    expect(nomeDoBloco(par("08:00"), "08:00", "09:00")).toBe("Começo do dia");
    expect(nomeDoBloco(par("21:00"), "21:00", "22:00")).toBe("Noite");
  });
  it("tarefa sozinha ganha nome curto só quando o assunto é conhecido", () => {
    expect(nomeDoBloco([t("Treinar e enviar foto", "06:00", "07:00")], "06:00", "07:00")).toBe("Treino");
    expect(nomeDoBloco([t("Escolher fruta", "16:00", "16:05")], "16:00", "16:05")).toBe("Escolher fruta");
  });
  it("mensagem depois do almoço não é almoço", () => {
    expect(nomeDoBloco([t("Janela de WhatsApp depois do almoço", "14:40", "15:00")], "14:40", "15:00")).toBe("Mensagens");
  });
  it("assunto de poucos minutos não esconde o resto do bloco", () => {
    expect(nomeDoBloco([t("Beber água", "16:00", "16:05", "A"), t("Organizar armário", "16:00", "16:30", "B")], "16:00", "16:35")).toBe("Bloco das 16h às 16h35");
  });
  it("treinar a equipe não é treino", () => {
    expect(nomeDoBloco([t("Treinar a equipe nas objeções", "10:00", "11:00"), t("Outra", "10:00", "10:10")], "10:00", "11:10")).toBe("Plano");
  });
  it("sem assunto e com planos diferentes, usa a janela", () => {
    expect(nomeDoBloco([t("X", "09:00", "09:30", "A"), t("Y", "09:30", "10:00", "B")], "09:00", "10:00")).toBe("Bloco das 9h às 10h");
  });
});

describe("choquesDoDia", () => {
  const b = (chave: string, inicio: string, fim: string) => ({ chave, titulo: chave, inicio, fim });
  it("marca os dois lados e ignora quem só encosta", () => {
    const choques = choquesDoDia([b("Comercial", "09:00", "09:30"), b("Moai", "09:00", "10:00"), b("Foco", "10:00", "11:00")]);
    expect([...choques.keys()].sort()).toEqual(["Comercial", "Moai"]);
    expect(textoDoChoque(choques.get("Comercial")!)).toBe("Choque de horário com Moai (9h às 10h). Mude um deles de hora.");
  });
});

describe("avisoDeExcesso", () => {
  it("avisa quando não cabe e cala quando cabe", () => {
    expect(avisoDeExcesso({ inicio: "09:00", fim: "10:00", minutos: 90, itens: [1, 2] })).toBe("São 2 tarefas somando 1h30 em 1h.");
    expect(avisoDeExcesso({ inicio: "09:00", fim: "10:00", minutos: 60, itens: [1, 2] })).toBeNull();
  });
});

describe("distribuirColunas", () => {
  const pos = (minInicio: number, minFim: number) => ({ minInicio, minFim, coluna: 0, colunas: 1 });
  it("põe lado a lado só quem se sobrepõe", () => {
    const [a, b, c] = distribuirColunas([pos(900, 1020), pos(960, 965), pos(1020, 1050)]);
    expect([a.coluna, a.colunas, b.coluna, b.colunas]).toEqual([0, 2, 1, 2]);
    expect(c.colunas).toBe(1);
  });
});
