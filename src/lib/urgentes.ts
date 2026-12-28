export type UrgenteItem = {
  prazo: string | null;
  concluida: boolean;
  created_at: string;
  impacto?: number;
  esforco?: number;
};

export type QuadranteEisenhowerId =
  | "fazer-agora"
  | "agendar"
  | "delegar"
  | "eliminar-ou-reavaliar";

export type QuadranteEisenhower = {
  id: QuadranteEisenhowerId;
  label: string;
  detalhe: string;
  orientacao: string;
};

export const QUADRANTES_EISENHOWER: QuadranteEisenhower[] = [
  {
    id: "fazer-agora",
    label: "Fazer agora",
    detalhe: "Urgente e importante",
    orientacao: "Resolva primeiro, um por vez.",
  },
  {
    id: "agendar",
    label: "Agendar",
    detalhe: "Importante, não urgente",
    orientacao: "Coloque na semana antes de virar urgência.",
  },
  {
    id: "delegar",
    label: "Delegar",
    detalhe: "Urgente, não importante",
    orientacao: "Passe para outra pessoa e cobre o retorno.",
  },
  {
    id: "eliminar-ou-reavaliar",
    label: "Eliminar ou reavaliar",
    detalhe: "Nem urgente, nem importante",
    orientacao: "Tire da frente ou confirme se precisa mesmo.",
  },
];

/** Importância usa o impacto já gravado na ação avulsa. */
export const ehImportante = (impacto: number | undefined) => (impacto ?? 0) >= 6;

/** Impacto compatível com o banco atual para a resposta Sim ou Não. */
export const impactoPorImportancia = (importante: boolean) => (importante ? 8 : 3);

const diaISO = (data: Date) =>
  `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(
    data.getDate(),
  ).padStart(2, "0")}`;

/** Prazo em palavras simples, para leitura rápida da lista de urgentes. */
export function prazoEmPalavras(
  prazo: string | null,
  hoje = new Date(),
): { texto: string; estado: "atrasado" | "hoje" | "amanha" | "futuro" | "sem-prazo" } {
  if (!prazo) return { texto: "sem prazo", estado: "sem-prazo" };
  const hojeISO = diaISO(hoje);
  const amanha = new Date(hoje);
  amanha.setDate(amanha.getDate() + 1);
  if (prazo < hojeISO) {
    const data = new Date(`${prazo}T12:00:00`).toLocaleDateString("pt-BR");
    return { texto: `atrasado, era ${data}`, estado: "atrasado" };
  }
  if (prazo === hojeISO) return { texto: "hoje", estado: "hoje" };
  if (prazo === diaISO(amanha)) return { texto: "amanhã", estado: "amanha" };
  return {
    texto: new Date(`${prazo}T12:00:00`).toLocaleDateString("pt-BR"),
    estado: "futuro",
  };
}

/** Urgente é prazo atrasado, hoje ou amanhã. Sem prazo não é urgente. */
export function ehUrgente(prazo: string | null, hoje = new Date()): boolean {
  const estado = prazoEmPalavras(prazo, hoje).estado;
  return estado === "atrasado" || estado === "hoje" || estado === "amanha";
}

/** Classifica na Matriz de Eisenhower com os dados que já existem. */
export function quadranteEisenhower(
  item: Pick<UrgenteItem, "prazo" | "impacto">,
  hoje = new Date(),
): QuadranteEisenhower {
  const urgente = ehUrgente(item.prazo, hoje);
  const importante = ehImportante(item.impacto);
  const id: QuadranteEisenhowerId =
    urgente && importante
      ? "fazer-agora"
      : importante
        ? "agendar"
        : urgente
          ? "delegar"
          : "eliminar-ou-reavaliar";
  return QUADRANTES_EISENHOWER.find((q) => q.id === id) ?? QUADRANTES_EISENHOWER[3];
}

/**
 * Ordem da lista: atrasado e de hoje primeiro para não esconder o que venceu.
 * Dentro de cada grupo, alto impacto e baixo esforço sobe primeiro.
 * Depois vale o prazo mais próximo, com maior impacto e menor esforço no desempate.
 */
export function ordenarUrgentes<T extends UrgenteItem>(itens: T[], hoje = new Date()): T[] {
  const grupo = (item: T) => {
    if (item.concluida) return 3;
    const estado = prazoEmPalavras(item.prazo, hoje).estado;
    if (estado === "atrasado" || estado === "hoje") return 0;
    if (ehPrioridadeMaxima(item)) return 1;
    return 2;
  };
  return [...itens].sort((a, b) => {
    const grupos = grupo(a) - grupo(b);
    if (grupos !== 0) return grupos;
    const prioridade = Number(ehPrioridadeMaxima(b)) - Number(ehPrioridadeMaxima(a));
    if (prioridade !== 0) return prioridade;
    if (a.prazo && b.prazo && a.prazo !== b.prazo)
      return a.prazo.localeCompare(b.prazo);
    if (a.prazo && !b.prazo) return -1;
    if (!a.prazo && b.prazo) return 1;
    const impacto = (b.impacto ?? 0) - (a.impacto ?? 0);
    if (impacto !== 0) return impacto;
    const esforco = (a.esforco ?? 10) - (b.esforco ?? 10);
    if (esforco !== 0) return esforco;
    return b.created_at.localeCompare(a.created_at);
  });
}

export type QuadranteImpactoEsforcoId =
  | "fazer-primeiro"
  | "planejar"
  | "encaixar"
  | "reavaliar";

export type QuadranteImpactoEsforco = {
  id: QuadranteImpactoEsforcoId;
  label: string;
  detalhe: string;
  orientacao: string;
};

export const QUADRANTES_IMPACTO_ESFORCO: QuadranteImpactoEsforco[] = [
  {
    id: "fazer-primeiro",
    label: "Fazer primeiro",
    detalhe: "Alto impacto e baixo esforço",
    orientacao: "Prioridade máxima: maior retorno com menor esforço.",
  },
  {
    id: "planejar",
    label: "Planejar",
    detalhe: "Alto impacto e alto esforço",
    orientacao: "Quebre em passos e coloque na semana.",
  },
  {
    id: "encaixar",
    label: "Encaixar",
    detalhe: "Baixo impacto e baixo esforço",
    orientacao: "Faça num encaixe curto, sem roubar o foco.",
  },
  {
    id: "reavaliar",
    label: "Reavaliar",
    detalhe: "Baixo impacto e alto esforço",
    orientacao: "Questione se precisa mesmo ou se dá para delegar.",
  },
];

/** Prioridade máxima dela: alto impacto com baixo esforço. */
export const ehPrioridadeMaxima = (item: Pick<UrgenteItem, "impacto" | "esforco">) =>
  (item.impacto ?? 0) >= 6 && (item.esforco ?? 10) <= 5;

export function quadranteImpactoEsforco(
  item: Pick<UrgenteItem, "impacto" | "esforco">,
): QuadranteImpactoEsforco {
  const altoImpacto = (item.impacto ?? 0) >= 6;
  const baixoEsforco = (item.esforco ?? 10) <= 5;
  const id: QuadranteImpactoEsforcoId =
    altoImpacto && baixoEsforco
      ? "fazer-primeiro"
      : altoImpacto
        ? "planejar"
        : baixoEsforco
          ? "encaixar"
          : "reavaliar";
  return QUADRANTES_IMPACTO_ESFORCO.find((q) => q.id === id) ?? QUADRANTES_IMPACTO_ESFORCO[3];
}

/** Dentro de um quadrante: maior impacto primeiro, menor esforço desempata. */
export function ordenarImpactoEsforco<T extends UrgenteItem>(itens: T[]): T[] {
  return [...itens].sort((a, b) => {
    const impacto = (b.impacto ?? 0) - (a.impacto ?? 0);
    if (impacto !== 0) return impacto;
    const esforco = (a.esforco ?? 10) - (b.esforco ?? 10);
    if (esforco !== 0) return esforco;
    return b.created_at.localeCompare(a.created_at);
  });
}
