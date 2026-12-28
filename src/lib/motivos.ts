import { fimDoBloco, referenciaBloco, type BlocoComOrigem, type BlocoExecucao } from "@/lib/hoje";

export const MOTIVOS = [
  { id: "demanda_equipe", label: "Demanda da equipe" },
  { id: "paciente", label: "Paciente" },
  { id: "sem_clareza", label: "Não tinha clareza" },
  { id: "cansaco", label: "Cansaço" },
  { id: "adiei", label: "Adiei" },
  { id: "outro", label: "Outro" },
] as const;

export type MotivoId = (typeof MOTIVOS)[number]["id"];

/**
 * "Outro" só existe com a descrição escrita: sem texto ele não explica nada,
 * e o banco rejeita (constraint bloco_motivos_outro_com_texto).
 */
export const MOTIVO_EXIGE_TEXTO: MotivoId = "outro";
export const exigeTexto = (motivo: MotivoId) => motivo === MOTIVO_EXIGE_TEXTO;
export const MOTIVO_LABEL: Record<MotivoId, string> = Object.fromEntries(
  MOTIVOS.map((m) => [m.id, m.label]),
) as Record<MotivoId, string>;

// A referência do bloco mudou de casa para lib/hoje, junto do tipo do bloco:
// ela identifica o bloco, e motivo de falta e prioridade do dia são dois usos
// dela, não dois formatos. Continua exportada daqui porque é por aqui que o
// app a importa.
export { referenciaBloco } from "@/lib/hoje";

export const chaveMotivo = (referencia: string, data: string) => `${referencia}|${data}`;

/** Bloco próprio cujo horário terminou e que não foi marcado como feito. */
export function naoExecutado(b: BlocoExecucao, agora: Date) {
  return b.tipo !== "google" && !b.concluido && fimDoBloco(b).getTime() <= agora.getTime();
}

/** Resumo da semana: total não executado e contagem por motivo (mais frequente primeiro). */
export function resumoNaoExecutados(
  blocos: BlocoComOrigem[],
  motivos: Map<string, MotivoId>,
  agora: Date,
) {
  const perdidos = blocos.filter((b) => naoExecutado(b, agora));
  const contagem = new Map<MotivoId, number>();
  let semMotivo = 0;
  perdidos.forEach((b) => {
    const ref = referenciaBloco(b);
    const motivo = ref ? motivos.get(chaveMotivo(ref, b.data)) : undefined;
    if (motivo) contagem.set(motivo, (contagem.get(motivo) ?? 0) + 1);
    else semMotivo++;
  });
  const porMotivo = [...contagem.entries()]
    .map(([motivo, total]) => ({ motivo, label: MOTIVO_LABEL[motivo], total }))
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));
  return { total: perdidos.length, semMotivo, porMotivo };
}

const AJUSTE_POR_MOTIVO: Record<MotivoId, string> = {
  demanda_equipe: "Proteger o bloco com a fila de pendências da equipe em horário separado.",
  paciente: "Deixar uma folga depois do bloco para paciente que chega fora de hora.",
  sem_clareza: "Escrever o primeiro passo de 2 minutos antes de agendar o bloco.",
  cansaco: "Mover o bloco para a manhã, antes da queda de energia da tarde.",
  adiei: "Colocar o bloco como primeira tarefa da manhã, com versão mínima definida.",
  outro: "Revisar o motivo registrado e ajustar o horário ou o tamanho do bloco.",
};

/**
 * Leitura honesta da semana passada: só entram blocos de tarefas escolhidas
 * no planejamento daquela semana. Rotina recorrente, compromisso fixo e
 * ação avulsa fora do planejamento não viram falta. Sem planejamento salvo
 * ou sem bloco agendado das ações escolhidas, o resultado é vazio e a tela
 * mostra esse estado, sem inventar número.
 */
export const LIMITE_FICOU_PARA_TRAS = 5;

export function resumoPlanejadosSemana(
  blocos: (BlocoComOrigem & { titulo?: string; detalhe?: string; inicio?: string })[],
  motivos: Map<string, MotivoId>,
  agora: Date,
  acoesPlanejadas: string[] | null | undefined,
) {
  const escolhidas = new Set(acoesPlanejadas ?? []);
  const planejados = blocos.filter(
    (b) =>
      b.tipo === "plano" &&
      !!b.tarefaId &&
      escolhidas.has(b.tarefaId) &&
      (fimDoBloco(b).getTime() <= agora.getTime() || b.concluido),
  );
  const executados = planejados.filter((b) => b.concluido).length;
  const perdidos = planejados.filter((b) => !b.concluido);
  const contagem = new Map<MotivoId, number>();
  perdidos.forEach((b) => {
    const ref = referenciaBloco(b);
    const motivo = ref ? motivos.get(chaveMotivo(ref, b.data)) : undefined;
    if (motivo) contagem.set(motivo, (contagem.get(motivo) ?? 0) + 1);
  });
  const porMotivo = [...contagem.entries()]
    .map(([motivo, total]) => ({ motivo, label: MOTIVO_LABEL[motivo], total }))
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));
  const titulos = new Map<string, number>();
  perdidos.forEach((b) => {
    if (b.titulo) titulos.set(b.titulo, (titulos.get(b.titulo) ?? 0) + 1);
  });
  const blocoMaisPerdido = [...titulos.entries()]
    .map(([titulo, total]) => ({ titulo, total }))
    .sort((a, b) => b.total - a.total || a.titulo.localeCompare(b.titulo))[0] ?? null;
  const motivoPrincipal = porMotivo[0] ?? null;
  // Lista curta do que ficou para trás, mesma regra do card: só bloco
  // planejado. Mais relevante primeiro: com motivo registrado, depois a
  // tarefa que mais se repetiu, depois o mais antigo. Nome real da tarefa;
  // o genérico só aparece se o nome não existir em lugar nenhum.
  const repeticoes = new Map<string, number>();
  perdidos.forEach((b) => {
    if (b.tarefaId) repeticoes.set(b.tarefaId, (repeticoes.get(b.tarefaId) ?? 0) + 1);
  });
  const ficaramParaTras = perdidos
    .map((b) => {
      const ref = referenciaBloco(b);
      const motivo = ref ? motivos.get(chaveMotivo(ref, b.data)) : undefined;
      const tituloReal = b.titulo && b.titulo !== "Plano de ação" ? b.titulo : null;
      return {
        id: b.id,
        data: b.data,
        inicio: b.inicio ?? "",
        titulo: tituloReal ?? b.detalhe ?? "Bloco planejado",
        motivoLabel: motivo ? MOTIVO_LABEL[motivo] : null,
        repeticoes: b.tarefaId ? (repeticoes.get(b.tarefaId) ?? 1) : 1,
      };
    })
    .sort(
      (a, b) =>
        Number(!!b.motivoLabel) - Number(!!a.motivoLabel) ||
        b.repeticoes - a.repeticoes ||
        a.data.localeCompare(b.data) ||
        a.inicio.localeCompare(b.inicio),
    )
    .slice(0, LIMITE_FICOU_PARA_TRAS)
    .map(({ repeticoes: _repeticoes, ...item }) => item);
  return {
    temPlanejamento: escolhidas.size > 0,
    planejados: planejados.length,
    executados,
    naoExecutados: perdidos.length,
    percentual: planejados.length ? Math.round((executados / planejados.length) * 100) : null,
    porMotivo,
    ficaramParaTras,
    restantesParaTras: Math.max(0, perdidos.length - ficaramParaTras.length),
    blocoMaisPerdido,
    ajuste: motivoPrincipal
      ? AJUSTE_POR_MOTIVO[motivoPrincipal.motivo]
      : blocoMaisPerdido
        ? `Reagendar ${blocoMaisPerdido.titulo} em horário protegido, com primeiro passo de 2 minutos.`
        : null,
  };
}
