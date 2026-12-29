import { ehBloqueio } from "@/lib/bloqueio";
import { useMemo } from "react";
import { useActions } from "@/hooks/useActions";
import { useAgendamentos } from "@/hooks/useAgendamentos";
import { useCompromissos } from "@/hooks/useCompromissos";
import { useGoogleBusyBlocks } from "@/hooks/useGoogleCalendar";
import { useExecucoes, usePlanos } from "@/hooks/usePlanos";
import { hhmm, horaFim, type Agendamento } from "@/lib/agenda";
import { todayISO } from "@/lib/metas";

export type BlocoAgendaDia = {
  id: string;
  /** Data do bloco (YYYY-MM-DD). */
  data: string;
  /** Id do registro de origem (agendamento, ação avulsa, ocorrência de compromisso ou bloco Google). */
  origemId: string;
  titulo: string;
  detalhe: string;
  inicio: string;
  fim: string;
  tipo: "plano" | "avulsa" | "compromisso" | "google";
  /** Área da meta (plano), da ação avulsa ou do compromisso. Dá a cor do bloco. */
  area?: string | null;
  concluido?: boolean;
  /** Apenas para blocos de plano. */
  tarefaId?: string;
  agendamento?: Agendamento;
  /** Apenas para blocos de plano: menor ação que destrava a tarefa. */
  primeiroPasso?: string | null;
  /** Apenas para blocos de plano: critério mínimo de entrega. */
  versaoMinima?: string | null;
  ordem?: number | null;
  impacto?: number | null;
  esforco?: number | null;
  /** Bloco de fila na grade: tarefas da mesma ancora, em ordem de prioridade. */
  filaItens?: BlocoAgendaDia[];
};

type AgendaOptions = {
  excluirAgendamentoId?: string;
  excluirAcaoId?: string;
};

/** Blocos de agenda num intervalo de datas (inclusive), de todas as fontes. */
export function useAgendaPeriodo(
  inicio: string,
  fim: string,
  options: AgendaOptions = {},
) {
  const { data: agendamentos = [], isLoading: carregandoAgendamentos } =
    useAgendamentos(inicio, fim);
  const { data: compromissos = [], isLoading: carregandoCompromissos } =
    useCompromissos(inicio, fim);
  const { data: actions = [], isLoading: carregandoAcoes } = useActions();
  // Com arquivadas: agendamento materializado de meta finalizada continua
  // na agenda, e sem a tarefa no mapa o bloco cai no titulo generico
  // "Plano de acao" em vez do nome real.
  const { data: planos = [], isLoading: carregandoPlanos } = usePlanos({
    incluirArquivadas: true,
  });
  const { data: execucoes = [] } = useExecucoes();
  // Horarios ocupados vindos da agenda do Google (sem titulo, so o intervalo).
  const { data: googleBusy = [], isLoading: carregandoGoogle } =
    useGoogleBusyBlocks(inicio, fim);

  const tarefas = useMemo(() => {
    const mapa = new Map<
      string,
      {
        titulo: string;
        detalhe: string;
        area: string | null;
        primeiroPasso: string | null;
        versaoMinima: string | null;
        ordem: number;
        impacto: number;
        esforco: number;
      }
    >();
    planos.forEach((plano) =>
      plano.tarefas.forEach((tarefa) =>
        mapa.set(tarefa.id, {
          titulo: tarefa.descricao,
          detalhe: `${plano.titulo}${plano.meta?.area ? ` · ${plano.meta.area}` : ""}`,
          area: plano.meta?.area ?? null,
          primeiroPasso: tarefa.primeiro_passo,
          versaoMinima: tarefa.versao_minima,
          ordem: tarefa.ordem,
          impacto: tarefa.impacto,
          esforco: tarefa.esforco,
        }),
      ),
    );
    return mapa;
  }, [planos]);

  const agendamentosFeitos = useMemo(
    () =>
      new Set(
        execucoes
          .map((execucao) => execucao.agendamento_id)
          .filter(Boolean) as string[],
      ),
    [execucoes],
  );

  const blocos = useMemo<BlocoAgendaDia[]>(() => {
    const dosPlanos = agendamentos
      .filter((item) => item.id !== options.excluirAgendamentoId)
      .map((item): BlocoAgendaDia => {
        const tarefa = tarefas.get(item.tarefa_id);
        const hInicio = hhmm(item.hora_inicio);
        return {
          id: `plano-${item.id}`,
          data: item.data,
          origemId: item.id,
          titulo: tarefa?.titulo ?? "Plano de ação",
          detalhe: tarefa?.detalhe ?? "Ação planejada",
          inicio: hInicio,
          fim: horaFim(hInicio, item.duracao_minutos),
          tipo: "plano",
          area: tarefa?.area ?? null,
          concluido: agendamentosFeitos.has(item.id),
          tarefaId: item.tarefa_id,
          agendamento: item,
          primeiroPasso: tarefa?.primeiroPasso ?? null,
          versaoMinima: tarefa?.versaoMinima ?? null,
          ordem: tarefa?.ordem ?? null,
          impacto: tarefa?.impacto ?? null,
          esforco: tarefa?.esforco ?? null,
        };
      });

    const avulsas = actions
      .filter(
        (action) =>
          action.id !== options.excluirAcaoId &&
          action.data_agendada &&
          action.data_agendada >= inicio &&
          action.data_agendada <= fim &&
          action.hora_inicio &&
          action.duracao_minutos,
      )
      .map((action): BlocoAgendaDia => {
        const hInicio = hhmm(action.hora_inicio);
        return {
          id: `avulsa-${action.id}`,
          data: action.data_agendada as string,
          origemId: action.id,
          titulo: action.descricao,
          detalhe: `${action.area} · ação avulsa`,
          inicio: hInicio,
          fim: horaFim(hInicio, action.duracao_minutos ?? 0),
          tipo: "avulsa",
          area: action.area ?? null,
          concluido: action.concluida,
          impacto: action.impacto,
          esforco: action.esforco,
        };
      });

    const fixos = compromissos.map((compromisso): BlocoAgendaDia => ({
      id: `compromisso-${compromisso.id}`,
      data: compromisso.data,
      origemId: compromisso.id,
      titulo: compromisso.titulo,
      detalhe: ehBloqueio(compromisso)
        ? "Horário bloqueado"
        : `${compromisso.area} · compromisso`,
      inicio: hhmm(compromisso.hora_inicio),
      fim: hhmm(compromisso.hora_fim),
      // Como o horário do Google: ocupa a agenda, mas não é algo a cumprir.
      tipo: ehBloqueio(compromisso) ? "google" : "compromisso",
      area: compromisso.area ?? null,
      concluido: compromisso.concluido,
    }));

    const doGoogle = googleBusy.map((bloco): BlocoAgendaDia => ({
      id: `google-${bloco.id}`,
      data: bloco.data,
      origemId: bloco.id,
      titulo: "Horário ocupado",
      detalhe: "Google Agenda",
      inicio: hhmm(bloco.hora_inicio),
      fim: hhmm(bloco.hora_fim),
      tipo: "google",
      area: null,
    }));

    return [...dosPlanos, ...avulsas, ...fixos, ...doGoogle].sort(
      (a, b) => a.data.localeCompare(b.data) || a.inicio.localeCompare(b.inicio),
    );
  }, [
    actions,
    agendamentos,
    agendamentosFeitos,
    compromissos,
    fim,
    googleBusy,
    inicio,
    options.excluirAcaoId,
    options.excluirAgendamentoId,
    tarefas,
  ]);

  return {
    blocos,
    isLoading:
      carregandoAgendamentos ||
      carregandoGoogle ||
      carregandoCompromissos ||
      carregandoAcoes ||
      carregandoPlanos,
  };
}

export function useAgendaDoDia(data: string, options: AgendaOptions = {}) {
  const dataConsulta = data || todayISO();
  return useAgendaPeriodo(dataConsulta, dataConsulta, options);
}
