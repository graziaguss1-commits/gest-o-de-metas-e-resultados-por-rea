import {
  formatDuracao,
  horarioEmMinutos,
  intervalosConflitam,
  minutosEmHorario,
} from "@/lib/agenda";
import {
  agruparFila,
  ordenarFila,
  rotuloCurtoJanela,
  rotuloJanela,
  type ItemFila,
} from "@/lib/filaBloco";

/**
 * Menor distância entre dois inícios para virarem blocos separados. Abaixo
 * disso um cobriria o outro na grade, porque bloco curto tem altura mínima.
 */
export const MINUTOS_MINIMOS_BLOCO = 30;

/** Sobra pequena não emenda um bloco no outro nem vira aviso de excesso. */
const TOLERANCIA = 10;

/** Até aqui a tarefa cabe no meio de outra (beber água) e não é choque. */
export const MINUTOS_SEM_CHOQUE = 5;

export type TarefaDoBloco = ItemFila & {
  titulo: string;
  plano?: string | null;
};

export type BlocoCalendario<T extends TarefaDoBloco> = {
  inicio: string;
  fim: string;
  titulo: string;
  minutos: number;
  itens: T[];
};

const duracao = (item: { inicio: string; fim: string }) =>
  Math.max(1, horarioEmMinutos(item.fim) - horarioEmMinutos(item.inicio));

const semAcento = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Dão nome ao bloco inteiro, mesmo ocupando poucos minutos dele. */
const MARCOS: { nome: string; quando: (texto: string, inicio: number) => boolean }[] = [
  { nome: "Networking", quando: (t) => /\bnetworking\b/.test(t) },
  { nome: "Almoço", quando: (t) => /^almoco\b/.test(t) },
  { nome: "Treino", quando: (t) => /\btrein(o|ar)\b(?! a equipe)/.test(t) },
  { nome: "Começo do dia", quando: (t, h) => /\britual\b|\bgratidao\b/.test(t) && h < 12 * 60 },
  { nome: "Noite", quando: (t, h) => /\britual\b|\bbiblia\b/.test(t) && h >= 18 * 60 },
];

/** A ordem importa: a primeira regra que serve define o assunto da tarefa. */
const ASSUNTOS: [string, RegExp][] = [
  ["Processos", /^(definir|criar|avancar|conectar)\b/],
  ["Prospecção", /prospec|iniciar \d+ conversas/],
  ["Reunião", /\breuniao\b/],
  ["Análises", /^(analis|avaliar|revisar|fechar|conferir)|\bnps\b/],
  ["Comercial", /\bleads?\b|orcamento|pagamento|cancelad|enviar mensagem|cobrar/],
  ["Pendências da equipe", /\bpendencias\b/],
  ["Mensagens", /whatsapp|e-?mail/],
  ["Conteúdo", /\bstor(y|ies)\b|\breels?\b|instagram|carross|\bgravar\b|\bpostar\b/],
  ["Financeiro", /nota fiscal|conciliacao|investir|\bgastos\b/],
  ["Estudo", /\baula\b|\blivro\b|\bler\b/],
  ["Casa", /\babraco\b|\bjantar\b/],
  ["Água", /\bagua\b/],
];

/**
 * Nome do bloco pelo que há dentro dele: um marco do dia (almoço, treino),
 * senão o assunto que ocupa mais minutos. Sem assunto conhecido, usa o plano
 * comum ou a janela, e nunca um nome inventado.
 * Tarefa sozinha segue a mesma regra; o texto inteiro aparece no painel.
 */
export function nomeDoBloco(
  itens: Pick<TarefaDoBloco, "titulo" | "plano" | "inicio" | "fim">[],
  inicio: string,
  fim: string,
): string {
  const minutoInicial = horarioEmMinutos(inicio);
  const textos = itens.map((item) => semAcento(item.titulo));
  const marco = MARCOS.find((m) => textos.some((t) => m.quando(t, minutoInicial)));
  if (marco) return marco.nome;

  const minutosPorAssunto = new Map<string, number>();
  itens.forEach((item, indice) => {
    const assunto = ASSUNTOS.find(([, regra]) => regra.test(textos[indice]))?.[0];
    if (!assunto) return;
    minutosPorAssunto.set(assunto, (minutosPorAssunto.get(assunto) ?? 0) + duracao(item));
  });
  const [principal] = [...minutosPorAssunto].sort((a, b) => b[1] - a[1]);
  // Assunto que ocupa pouco do bloco esconderia o resto (agua no meio de outra coisa).
  const total = itens.reduce((soma, item) => soma + duracao(item), 0);
  if (principal && principal[1] * 3 >= total) return principal[0];

  if (itens.length === 1) return itens[0].titulo;
  const planos = [...new Set(itens.map((item) => item.plano).filter(Boolean))];
  return planos.length === 1 ? (planos[0] as string) : rotuloJanela(inicio, fim);
}

/**
 * Junta as tarefas de um dia em blocos: as que começam na mesma hora do
 * relógio e as que se sobrepõem ficam juntas.
 */
export function blocosDoDia<T extends TarefaDoBloco>(tarefas: T[]): BlocoCalendario<T>[] {
  const juntos: { inicio: number; fim: number; itens: T[] }[] = [];
  agruparFila(tarefas).forEach((grupo) => {
    const inicio = horarioEmMinutos(grupo.inicio);
    const fim = inicio + grupo.itens.reduce((soma, item) => soma + duracao(item), 0);
    const anterior = juntos[juntos.length - 1];
    const mesmaHora =
      anterior && Math.floor(anterior.inicio / 60) === Math.floor(inicio / 60);
    const encosta =
      anterior &&
      (inicio < anterior.inicio + MINUTOS_MINIMOS_BLOCO ||
        anterior.fim - inicio > TOLERANCIA);
    if (anterior && (mesmaHora || encosta)) {
      anterior.fim = Math.max(anterior.fim, fim);
      anterior.itens.push(...grupo.itens);
    } else {
      if (anterior) anterior.fim = Math.min(anterior.fim, inicio);
      juntos.push({ inicio, fim, itens: [...grupo.itens] });
    }
  });
  return juntos.map((bloco) => {
    const inicio = minutosEmHorario(bloco.inicio);
    const fim = minutosEmHorario(bloco.fim);
    const porHorario = new Map<string, T[]>();
    bloco.itens.forEach((item) =>
      porHorario.set(item.inicio, [...(porHorario.get(item.inicio) ?? []), item]),
    );
    const itens = [...porHorario.keys()]
      .sort()
      .flatMap((hora) => ordenarFila(porHorario.get(hora) as T[]));
    return {
      inicio,
      fim,
      titulo: nomeDoBloco(itens, inicio, fim),
      minutos: itens.reduce((soma, item) => soma + duracao(item), 0),
      itens,
    };
  });
}

type Intervalo = { chave: string; titulo: string; inicio: string; fim: string };

/** Com quem cada bloco do dia divide horário. Encostar não é choque. */
export function choquesDoDia(blocos: Intervalo[]): Map<string, Intervalo[]> {
  const choques = new Map<string, Intervalo[]>();
  blocos.forEach((bloco) => {
    const outros = blocos.filter(
      (outro) =>
        outro.chave !== bloco.chave &&
        intervalosConflitam(bloco.inicio, bloco.fim, outro.inicio, outro.fim),
    );
    if (outros.length) choques.set(bloco.chave, outros);
  });
  return choques;
}

export function textoDoChoque(outros: Intervalo[]): string {
  const lista = outros
    .map((o) => `${o.titulo} (${rotuloCurtoJanela(o.inicio, o.fim)})`)
    .join(" e ");
  return `Choque de horário com ${lista}. Mude um deles de hora.`;
}

/** Só avisa quando as tarefas não cabem na janela do bloco. */
export function avisoDeExcesso(bloco: {
  inicio: string;
  fim: string;
  minutos: number;
  itens: unknown[];
}): string | null {
  const janela = horarioEmMinutos(bloco.fim) - horarioEmMinutos(bloco.inicio);
  if (bloco.itens.length < 2 || bloco.minutos - janela <= TOLERANCIA) return null;
  return `São ${bloco.itens.length} tarefas somando ${formatDuracao(bloco.minutos)} em ${formatDuracao(janela)}.`;
}

/** Onde o bloco fica na grade: minutos do dia e a coluna que ele ocupa. */
export type PosicaoNaGrade = {
  minInicio: number;
  minFim: number;
  coluna: number;
  colunas: number;
};

/** Blocos que dividem espaço na tela ficam lado a lado, nunca um sobre o outro. */
export function distribuirColunas<B extends PosicaoNaGrade>(blocos: B[]): B[] {
  const fimVisual = (b: B) => Math.max(b.minFim, b.minInicio + MINUTOS_MINIMOS_BLOCO);
  const ordenados = [...blocos].sort(
    (a, b) => a.minInicio - b.minInicio || b.minFim - a.minFim,
  );
  let grupo: B[] = [];
  let fimDoGrupo = -1;
  const fechar = () => {
    const fins: number[] = [];
    grupo.forEach((bloco) => {
      let coluna = fins.findIndex((fim) => fim <= bloco.minInicio);
      if (coluna < 0) coluna = fins.length;
      fins[coluna] = fimVisual(bloco);
      bloco.coluna = coluna;
    });
    grupo.forEach((bloco) => (bloco.colunas = fins.length));
    grupo = [];
  };
  ordenados.forEach((bloco) => {
    if (grupo.length && bloco.minInicio >= fimDoGrupo) fechar();
    if (!grupo.length) fimDoGrupo = -1;
    grupo.push(bloco);
    fimDoGrupo = Math.max(fimDoGrupo, fimVisual(bloco));
  });
  fechar();
  return ordenados;
}
