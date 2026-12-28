import type { Database } from "@/integrations/supabase/types";

export type Meta = Database["public"]["Tables"]["metas"]["Row"];
export type MetaInsert = Database["public"]["Tables"]["metas"]["Insert"];
export type MetaUpdate = Database["public"]["Tables"]["metas"]["Update"];
export type MembroResumo = {
  id: string;
  full_name: string;
  avatar_url: string | null;
};

type MetaView = Database["public"]["Views"]["metas_with_responsavel"]["Row"];
export type MetaWithResponsavel = MetaView & {
  responsaveis: MembroResumo[];
};
export type Lancamento = Database["public"]["Tables"]["meta_lancamentos"]["Row"];
export type Comentario = Database["public"]["Tables"]["meta_comentarios"]["Row"];
export type Plano = Database["public"]["Tables"]["planos_acao"]["Row"];
export type Tarefa = Database["public"]["Tables"]["plano_tarefas"]["Row"];
export type AppSettings = Database["public"]["Tables"]["app_settings"]["Row"];

export type Status = "verde" | "amarelo" | "vermelho";

export const AREAS = [
  "Clínica",
  "Mentoria",
  "Pessoal",
  "Saúde",
  "Financeiro pessoal",
  "Espiritual",
  "Intelectual",
  "Conjugal",
  "Família",
  "Social",
  "Emocional",
  "Patrimônio",
  "Outro",
] as const;
export type Area = (typeof AREAS)[number];

export const PERIODICIDADES = ["mensal", "trimestral", "anual"] as const;
export type Periodicidade = (typeof PERIODICIDADES)[number];

/** Tipos de medição suportados por uma meta. */
export const METRIC_TYPES = [
  "quantidade",
  "financeiro",
  "percentual",
  "projeto",
  "habito",
  "tempo",
] as const;
export type MetricType = (typeof METRIC_TYPES)[number];

type MetricConfig = {
  label: string;
  alvoLabel: string;
  ajuda: string;
  alvoPlaceholder: string;
  /** Unidade fixa quando pode ser inferida automaticamente. */
  unidadeFixa?: string;
  /** Rótulo do campo de unidade quando o usuário precisa informá-la. */
  unidadeLabel?: string;
  unidadePlaceholder?: string;
  unidadeAjuda?: string;
  /** Opções fechadas de unidade (ex.: tempo). */
  unidadeOpcoes?: readonly string[];
  prefixo?: string;
  sufixo?: string;
};

export const METRIC_CONFIG: Record<MetricType, MetricConfig> = {
  quantidade: {
    label: "Quantidade",
    alvoLabel: "Quantidade-alvo",
    ajuda: "Conta quantos itens você quer atingir (pessoas, entregas, conteúdos).",
    alvoPlaceholder: "2",
    unidadeLabel: "O que será contado?",
    unidadePlaceholder: "mentorados",
    unidadeAjuda: "Exemplos: mentorados, pacientes, conteúdos.",
  },
  financeiro: {
    label: "Financeiro",
    alvoLabel: "Valor-alvo",
    ajuda: "Metas em dinheiro: faturamento, custo, investimento.",
    alvoPlaceholder: "120000",
    unidadeFixa: "R$",
    prefixo: "R$",
  },
  percentual: {
    label: "Percentual",
    alvoLabel: "Percentual-alvo",
    ajuda: "Metas de taxa: conversão, ocupação, churn.",
    alvoPlaceholder: "85",
    unidadeFixa: "%",
    sufixo: "%",
  },
  projeto: {
    label: "Projeto por etapas",
    alvoLabel: "Etapas automáticas",
    ajuda: "Cada plano de ação vinculado vira uma etapa; o total é calculado automaticamente.",
    alvoPlaceholder: "automático",
    unidadeFixa: "etapas",
    sufixo: "etapas",
  },
  habito: {
    label: "Hábito/frequência",
    alvoLabel: "Cumprimentos automáticos",
    ajuda:
      "Repetições de uma rotina. A frequência vem das ações do plano; o total é calculado automaticamente.",
    alvoPlaceholder: "automático",
    unidadeFixa: "cumprimentos",
    sufixo: "cumprimentos",
  },
  tempo: {
    label: "Tempo",
    alvoLabel: "Tempo-alvo",
    ajuda: "Metas de duração: horas de estudo, dias sem falha, minutos de resposta.",
    alvoPlaceholder: "40",
    unidadeLabel: "Unidade de tempo",
    unidadeOpcoes: ["horas", "dias", "minutos"] as const,
  },
};

/** Deduz o tipo de medição a partir da unidade (compatibilidade com metas antigas). */
export function inferMetricType(unidade: string | null | undefined): MetricType {
  const u = (unidade ?? "").trim().toLowerCase();
  if (u === "r$" || u === "brl") return "financeiro";
  if (u === "%") return "percentual";
  if (u === "etapas" || u === "etapa") return "projeto";
  if (["horas", "hora", "dias", "dia", "minutos", "minuto"].includes(u)) return "tempo";
  if (u.includes("por semana") || u.includes("por mês") || u.includes("por mes") || u.includes("por dia"))
    return "habito";
  return "quantidade";
}

export function getMetricType(
  meta: { metric_type?: string | null; unidade: string },
): MetricType {
  const t = meta.metric_type as MetricType | null | undefined;
  return t && (METRIC_TYPES as readonly string[]).includes(t) ? t : inferMetricType(meta.unidade);
}


export const STATUS_LABEL: Record<Status, string> = { verde: "No prazo", amarelo: "Em atenção", vermelho: "Em risco" };
export const STATUS_COLOR: Record<Status, { fg: string; bg: string }> = {
  verde: { fg: "var(--color-green)", bg: "var(--color-green-bg)" },
  amarelo: { fg: "var(--color-amber)", bg: "var(--color-amber-bg)" },
  vermelho: { fg: "var(--color-red)", bg: "var(--color-red-bg)" },
};

export function progressoReal(valorAtual: number, valorAlvo: number, isInverse: boolean): number {
  if (valorAlvo === 0) return 0;
  if (isInverse) return Math.max(0, Math.min(1, 1 - valorAtual / valorAlvo));
  return Math.max(0, Math.min(1, valorAtual / valorAlvo));
}

/**
 * Percentual atingido para o fechamento da meta.
 *
 * Reaproveita progressoReal, então a leitura final bate com a barra que ela
 * já via no card, inclusive na meta inversa. Alvo zero devolve null: sem
 * alvo não existe percentual honesto para mostrar, e a tela diz isso em vez
 * de inventar 0% ou 100%.
 */
export function percentualAtingido(
  valorFinal: number,
  valorAlvo: number,
  isInverse: boolean,
): number | null {
  if (!Number.isFinite(valorFinal) || !Number.isFinite(valorAlvo) || valorAlvo === 0) {
    return null;
  }
  return Math.round(progressoReal(valorFinal, valorAlvo, isInverse) * 100);
}

export type FaixaAtingimento = "verde" | "ambar" | "vermelho" | "neutro";

/** Faixa visual do fechamento, sem tom de punição. */
export function faixaAtingimento(percentual: number | null): {
  faixa: FaixaAtingimento;
  rotulo: string;
} {
  if (percentual === null) return { faixa: "neutro", rotulo: "Sem percentual" };
  if (percentual >= 100) return { faixa: "verde", rotulo: "Meta atingida" };
  if (percentual >= 80) return { faixa: "verde", rotulo: "Perto da meta" };
  if (percentual >= 40) return { faixa: "ambar", rotulo: "Meio caminho" };
  return { faixa: "vermelho", rotulo: "Começo do caminho" };
}

/**
 * Marcador do aprendizado gravado ao finalizar.
 *
 * Sem coluna nova no banco, o aprendizado mora em meta_comentarios com este
 * começo fixo. É o marcador que separa o fechamento de um comentário comum
 * e permite mostrar o texto na seção de finalizadas.
 */
export const MARCADOR_APRENDIZADO_FINALIZACAO =
  "Finalização da meta. O que aprendi / o que fica para 2027: ";

export function montarComentarioFinalizacao(aprendizado: string): string {
  return `${MARCADOR_APRENDIZADO_FINALIZACAO}${aprendizado.trim()}`;
}

/** Aprendizado do fechamento mais recente, ou null se ela não registrou. */
export function extrairAprendizadoFinalizacao(
  comentarios: Pick<Comentario, "conteudo" | "created_at">[],
): string | null {
  const deFinalizacao = comentarios
    .filter((c) => c.conteudo.startsWith(MARCADOR_APRENDIZADO_FINALIZACAO))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const ultimo = deFinalizacao[deFinalizacao.length - 1];
  if (!ultimo) return null;
  const texto = ultimo.conteudo.slice(MARCADOR_APRENDIZADO_FINALIZACAO.length).trim();
  return texto || null;
}

export function progressoEsperado(dataInicio: string, dataFim: string): number {
  const inicio = new Date(dataInicio).getTime();
  const fim = new Date(dataFim).getTime();
  const hoje = Date.now();
  if (fim <= inicio) return 1;
  if (hoje <= inicio) return 0;
  if (hoje >= fim) return 1;
  return (hoje - inicio) / (fim - inicio);
}

export function desvioPercentual(meta: Pick<Meta, "valor_atual" | "valor_alvo" | "data_inicio" | "data_fim" | "is_inverse">): number {
  return Math.round((progressoReal(meta.valor_atual, meta.valor_alvo, meta.is_inverse) - progressoEsperado(meta.data_inicio, meta.data_fim)) * 100);
}

/**
 * Meta de hábito: o resultado é a soma de cumprimentos de rotinas, não um
 * número que se digita. Essas metas são lidas por aderência — do que foi
 * pedido até hoje, quanto saiu — e não por quanto falta até o fim.
 */
export function ehHabito(
  meta: Pick<MetaWithResponsavel, "metric_type" | "unidade">,
): boolean {
  return meta.metric_type === "habito" || meta.unidade === "cumprimentos";
}

/** Corte do status de hábito: verde a partir da meta, amarelo na metade. */
export function statusDaAderencia(
  media: number | null,
  alvo: number,
): Status | null {
  if (media === null) return null;
  if (media >= alvo) return "verde";
  if (media >= alvo / 2) return "amarelo";
  return "vermelho";
}

/**
 * O ritmo dito em linguagem de decisão, sem ponto percentual.
 *
 * O desvio continua sendo a conta interna entre progresso e tempo, mas a
 * tela mostra só o que fazer com ele. Meta no começo não é atraso, e meta
 * perto do alvo merece ser lida pelo alvo, não pela distância do calendário.
 */
export function ritmoEmPalavras(
  desvio: number,
  contexto: { progresso?: number; esperado?: number } = {},
): string {
  const { progresso, esperado } = contexto;
  if (progresso != null && progresso >= 1) return "meta atingida";
  if (progresso != null && progresso >= 0.8) return "perto da meta";
  if (esperado != null && esperado <= 0.05) return "começando agora";
  if (desvio >= 5) return "à frente do ritmo";
  if (desvio > -5) return "no ritmo";
  if (desvio >= -20) return "precisa acelerar";
  return "bem atrás do ritmo";
}

export function formatValor(valor: number, unidade: string): string {
  const u = unidade.trim();
  if (u === "R$" || u.toLowerCase() === "brl") return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: valor % 1 === 0 ? 0 : 2 });
  if (u === "%") return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
  return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} ${u}`.trim();
}

/** Só o número, sem unidade (útil para "0 de 2 mentorados"). */
export function formatNumero(valor: number): string {
  return valor.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

/**
 * Texto de progresso conforme o tipo de medição.
 * Ex.: "0 de 2 mentorados", "R$ 0 de R$ 120.000", "0% de 85%".
 */
export function formatProgresso(
  meta: { valor_atual: number; valor_alvo: number; unidade: string; metric_type?: string | null },
): string {
  const tipo = getMetricType(meta);
  if (tipo === "projeto" && meta.valor_alvo === 0) {
    return "Nenhuma etapa vinculada";
  }
  if (tipo === "financeiro" || tipo === "percentual") {
    return `${formatValor(meta.valor_atual, meta.unidade)} de ${formatValor(meta.valor_alvo, meta.unidade)}`;
  }
  const u = meta.unidade.trim();
  return `${formatNumero(meta.valor_atual)} de ${formatNumero(meta.valor_alvo)}${u ? ` ${u}` : ""}`;
}



export function formatDateISOToBR(iso: string): string { const [y, m, d] = iso.split("-"); return `${d}/${m}/${y}`; }
export function todayISO(): string { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

/**
 * O prazo em linguagem de gente: "faltam 4 dias", "venceu há 32 dias".
 *
 * A porcentagem de prazo consumido obriga a converter tempo na cabeça, e
 * lado a lado com a porcentagem de resultado as duas se confundem — são
 * dois números em % medindo coisas diferentes. Dias respondem direto a
 * pergunta que importa: ainda da tempo?
 *
 * Acima de 60 dias vira mês, porque "faltam 97 dias" não ajuda ninguém a
 * decidir nada.
 */
export function prazoEmPalavras(dataFim: string, hoje = new Date()): string {
  const fim = new Date(`${dataFim}T12:00:00`);
  const base = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 12);
  const dias = Math.round((fim.getTime() - base.getTime()) / 86400000);

  if (dias === 0) return "vence hoje";
  if (dias === 1) return "falta 1 dia";
  if (dias === -1) return "venceu ontem";

  if (dias > 0) {
    if (dias <= 60) return `faltam ${dias} dias`;
    const meses = Math.round(dias / 30);
    return `faltam ${meses} meses`;
  }

  const atraso = Math.abs(dias);
  if (atraso <= 60) return `venceu há ${atraso} dias`;
  const meses = Math.round(atraso / 30);
  return `venceu há ${meses} meses`;
}

/**
 * A ação semanal sob controle, lida da descrição da meta.
 *
 * Nesta fase não há coluna nova no banco: a descrição já guarda esse texto
 * nas metas de 2027. A leitura procura a frase que fala da ação semanal ou
 * do que está sob controle. Sem frase, devolve null e a tela diz que está
 * a definir, em vez de inventar uma ação.
 */
export function acaoSemanalDaMeta(descricao: string | null | undefined): string | null {
  const texto = (descricao ?? "").trim();
  if (!texto) return null;
  const frases = texto
    .split(/(?<=[.!?])\s+|\n+/)
    .map((f) => f.trim().replace(/^[-•*]\s*/, ""))
    .filter(Boolean);
  const marcadores = [
    "ação semanal",
    "acao semanal",
    "sob seu controle",
    "sob meu controle",
    "toda semana",
    "por semana",
  ];
  const achada = frases.find((f) =>
    marcadores.some((m) => f.toLowerCase().includes(m)),
  );
  if (!achada) return null;
  const limpa = achada
    .replace(/^ação semanal( sob (seu|meu) controle)?\s*[:-]\s*/i, "")
    .trim();
  return limpa ? limpa.charAt(0).toUpperCase() + limpa.slice(1) : null;
}

/**
 * Próximo passo de 2 minutos, por regra simples e honesta.
 *
 * Não promete o que o sistema não sabe: sem ação semanal definida, o passo
 * é definir. Com ação, o passo é abrir a semana e deixar o bloco pronto.
 */
export function proximoPassoDaMeta(
  meta: Pick<MetaWithResponsavel, "descricao" | "status" | "metric_type" | "unidade">,
): string {
  if (!acaoSemanalDaMeta(meta.descricao)) {
    return "Definir a ação semanal desta meta.";
  }
  if (meta.status === "vermelho") {
    return "Abrir a meta e escolher o menor ajuste desta semana.";
  }
  if (ehHabito(meta)) {
    return "Deixar o próximo bloco pronto na semana.";
  }
  return "Registrar o avanço desta semana ou deixar o bloco pronto.";
}

/** Meta que começa em 2027, para a leitura simplificada do ano. */
export function ehMeta2027(meta: Pick<Meta, "data_inicio">): boolean {
  return meta.data_inicio.startsWith("2027-");
}
