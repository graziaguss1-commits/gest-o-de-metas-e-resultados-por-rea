import { describe, expect, it } from "vitest";
import { agruparFila, entradasDaGrade, ordenarFila, rotuloCurtoJanela, rotuloJanela, type ItemFila } from "@/lib/filaBloco";

const tarefa = (extra: Partial<ItemFila> & { titulo: string }): ItemFila => ({
  inicio: "09:00",
  fim: "09:10",
  tipo: "plano",
  ...extra,
});

describe("agruparFila", () => {
  it("agrupa tarefas da mesma ancora com janela pela soma das duracoes", () => {
    const grupos = agruparFila([
      tarefa({ titulo: "Video", ordem: 1 }),
      tarefa({ titulo: "Orcamentos", ordem: 2, fim: "09:20" }),
      tarefa({ titulo: "Pagamentos", ordem: 3 }),
    ]);
    expect(grupos).toHaveLength(1);
    expect(grupos[0].agrupado).toBe(true);
    expect(grupos[0].fimJanela).toBe("09:40");
    expect(grupos[0].itens.map((i) => i.titulo)).toEqual(["Video", "Orcamentos", "Pagamentos"]);
  });

  it("compromisso fixo nao entra na fila e mantem horario proprio", () => {
    const grupos = agruparFila([
      tarefa({ titulo: "A", ordem: 1 }),
      tarefa({ titulo: "B", ordem: 2 }),
      { titulo: "Reuniao", inicio: "09:00", fim: "10:00", tipo: "compromisso" },
    ]);
    const fixo = grupos.find((g) => g.itens[0].titulo === "Reuniao");
    expect(fixo?.agrupado).toBe(false);
    expect(fixo?.fimJanela).toBe("10:00");
    expect(grupos.find((g) => g.agrupado)?.itens).toHaveLength(2);
  });

  it("tarefa sozinha na ancora nao vira fila", () => {
    const grupos = agruparFila([tarefa({ titulo: "Solo" })]);
    expect(grupos[0].agrupado).toBe(false);
  });
});

describe("entradasDaGrade", () => {
  it("fila das 15h entra na grade depois do bloco das 8h, no horario da ancora", () => {
    const entradas = entradasDaGrade(
      agruparFila([
        tarefa({ titulo: "Fila A", inicio: "15:00", fim: "15:20", ordem: 1 }),
        tarefa({ titulo: "Fila B", inicio: "15:00", fim: "15:25", ordem: 2 }),
        tarefa({ titulo: "Manha", inicio: "08:00", fim: "08:30" }),
      ]),
    );
    expect(entradas.map((e) => [e.inicio, e.fim])).toEqual([
      ["08:00", "08:30"],
      ["15:00", "15:45"],
    ]);
    expect(entradas[1].grupo.itens.map((i) => i.titulo)).toEqual(["Fila A", "Fila B"]);
  });
});

describe("ordenarFila", () => {
  it("ordem definida ganha, impacto e esforco desempatam", () => {
    const ordenados = ordenarFila([
      tarefa({ titulo: "Sem ordem impacto baixo", impacto: 3, esforco: 2 }),
      tarefa({ titulo: "Sem ordem impacto alto esforco alto", impacto: 9, esforco: 8 }),
      tarefa({ titulo: "Sem ordem impacto alto esforco baixo", impacto: 9, esforco: 2 }),
      tarefa({ titulo: "Primeira da fila", ordem: 1, impacto: 1 }),
    ]);
    expect(ordenados.map((i) => i.titulo)).toEqual([
      "Primeira da fila",
      "Sem ordem impacto alto esforco baixo",
      "Sem ordem impacto alto esforco alto",
      "Sem ordem impacto baixo",
    ]);
  });
});

describe("rotuloJanela", () => {
  it("mostra a janela sem minuto a minuto", () => {
    expect(rotuloJanela("09:00", "10:00")).toBe("Bloco das 9h às 10h");
    expect(rotuloJanela("14:00", "14:45")).toBe("Bloco das 14h às 14h45");
  });
});

describe("rotuloCurtoJanela", () => {
  it("mostra so a janela no topo do card", () => {
    expect(rotuloCurtoJanela("09:00", "10:00")).toBe("9h às 10h");
    expect(rotuloCurtoJanela("15:00", "15:45")).toBe("15h às 15h45");
  });
});

describe("ordenarFila nao mexe no item", () => {
  it("ordena sem exigir tipo, para a chamadora nao inventar um tipo falso", () => {
    // A grade da Semana usa tipo "acao", que nao existe em ItemFila. Se
    // ordenarFila voltar a exigir tipo, esta chamada para de compilar e
    // alguem de novo vai calar o erro reescrevendo o tipo para "plano".
    const itens = [
      { tipo: "acao" as const, titulo: "B", impacto: 3 },
      { tipo: "acao" as const, titulo: "A", impacto: 5 },
    ];
    expect(ordenarFila(itens).map((i) => i.titulo)).toEqual(["A", "B"]);
  });

  it("devolve os itens com o tipo original, nunca reescrito", () => {
    const itens = [{ tipo: "acao" as const, titulo: "A", ordem: 1 }];
    expect(ordenarFila(itens)[0].tipo).toBe("acao");
  });

  it("nao altera o array recebido", () => {
    const itens = [
      { tipo: "plano" as const, inicio: "09:00", fim: "09:30", titulo: "B" },
      { tipo: "plano" as const, inicio: "09:00", fim: "09:30", titulo: "A" },
    ];
    ordenarFila(itens);
    expect(itens.map((i) => i.titulo)).toEqual(["B", "A"]);
  });
});
