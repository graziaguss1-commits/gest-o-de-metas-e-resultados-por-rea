import { horarioEmMinutos } from "@/lib/agenda";

/**
 * O minimo que `ordenarFila` precisa. Ela ordena por ordem, impacto, esforco
 * e titulo, e nao olha `tipo` nem horario: quem so quer ordenar nao deveria
 * ser obrigada a ter `tipo`, senao a chamadora inventa um `tipo` falso.
 */
export type ItemOrdenavel = {
  ordem?: number | null;
  impacto?: number | null;
  esforco?: number | null;
  titulo?: string;
};

export type ItemFila = ItemOrdenavel & {
  inicio: string;
  fim: string;
  tipo: "plano" | "avulsa" | "compromisso" | "google";
};

export type GrupoFila<T extends ItemFila> = {
  inicio: string;
  /** Fim da janela do bloco: inicio mais a soma das duracoes da fila. */
  fimJanela: string;
  itens: T[];
  agrupado: boolean;
};

const comoHora = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;

/**
 * Ordem dentro do bloco: primeiro a ordem que ela ja definiu na tarefa,
 * depois impacto maior e esforco menor. Campo ausente nao vira numero
 * inventado: vai para o fim daquele criterio.
 */
export function ordenarFila<T extends ItemOrdenavel>(itens: T[]): T[] {
  const compara = (x: number, y: number) => (x === y ? 0 : x < y ? -1 : 1);
  return [...itens].sort((a, b) => {
    const ordem = compara(a.ordem ?? Number.POSITIVE_INFINITY, b.ordem ?? Number.POSITIVE_INFINITY);
    if (ordem !== 0) return ordem;
    const impacto = compara(b.impacto ?? Number.NEGATIVE_INFINITY, a.impacto ?? Number.NEGATIVE_INFINITY);
    if (impacto !== 0) return impacto;
    const esforco = compara(a.esforco ?? Number.POSITIVE_INFINITY, b.esforco ?? Number.POSITIVE_INFINITY);
    if (esforco !== 0) return esforco;
    return (a.titulo ?? "").localeCompare(b.titulo ?? "");
  });
}

/**
 * Agrupa tarefas com a mesma ancora em um bloco com janela.
 *
 * Ancora mais fila: o horario marca a janela, nao cada tarefa. Compromisso
 * fixo com outra pessoa e horario do Google nunca entram na fila, porque
 * eles tem hora propria. Grupo de uma tarefa so nao e fila.
 */
export function agruparFila<T extends ItemFila>(itens: T[]): GrupoFila<T>[] {
  const porAncora = new Map<string, T[]>();
  const grupos: GrupoFila<T>[] = [];

  itens.forEach((item) => {
    if (item.tipo === "plano" || item.tipo === "avulsa") {
      const lista = porAncora.get(item.inicio) ?? [];
      lista.push(item);
      porAncora.set(item.inicio, lista);
    } else {
      grupos.push({ inicio: item.inicio, fimJanela: item.fim, itens: [item], agrupado: false });
    }
  });

  porAncora.forEach((lista, inicio) => {
    if (lista.length < 2) {
      grupos.push({ inicio, fimJanela: lista[0].fim, itens: lista, agrupado: false });
      return;
    }
    const duracaoTotal = lista.reduce(
      (soma, item) => soma + Math.max(1, horarioEmMinutos(item.fim) - horarioEmMinutos(item.inicio)),
      0,
    );
    grupos.push({
      inicio,
      fimJanela: comoHora(horarioEmMinutos(inicio) + duracaoTotal),
      itens: ordenarFila(lista),
      agrupado: true,
    });
  });

  return grupos.sort((a, b) => a.inicio.localeCompare(b.inicio));
}

export type EntradaGrade<T extends ItemFila> = {
  inicio: string;
  fim: string;
  grupo: GrupoFila<T>;
};

/**
 * Entradas da grade de horas, na ordem do relogio.
 *
 * A fila entra como uma entrada so, com inicio na ancora e fim no fim da
 * janela: e isso que posiciona o bloco no horario da tarefa dentro da
 * grade, em vez de solto no topo da tela.
 */
export function entradasDaGrade<T extends ItemFila>(
  grupos: GrupoFila<T>[],
): EntradaGrade<T>[] {
  return [...grupos]
    .sort((a, b) => a.inicio.localeCompare(b.inicio))
    .map((grupo) => ({ inicio: grupo.inicio, fim: grupo.fimJanela, grupo }));
}

/** Rotulo da janela em linguagem dela: Bloco das 9h as 10h. */
export function rotuloJanela(inicio: string, fimJanela: string): string {
  const curto = (hora: string) => {
    const [h, m] = hora.split(":");
    return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
  };
  return `Bloco das ${curto(inicio)} às ${curto(fimJanela)}`;
}

/** Janela curta para o topo do card: 9h às 10h. */
export function rotuloCurtoJanela(inicio: string, fimJanela: string): string {
  const curto = (hora: string) => {
    const [h, m] = hora.split(":");
    return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
  };
  return `${curto(inicio)} às ${curto(fimJanela)}`;
}
