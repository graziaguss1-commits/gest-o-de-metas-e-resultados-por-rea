import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  RotateCcw,
  Save,
  Sparkles,
  Target,
} from "lucide-react";
import { faltaAgendar } from "@/lib/faltaAgendar";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  useExecucoes,
  usePlanos,
  useDesfazerExecucao,
  useRegistrarExecucao,
  useToggleTarefa,
} from "@/hooks/usePlanos";
import {
  actionQuadrant,
  actionScore,
  useActions,
  useToggleAction,
  type ActionItem,
} from "@/hooks/useActions";
import {
  useAgendamentos,
  useTarefasComHorario,
  useMaterializarRecorrencias,
} from "@/hooks/useAgendamentos";
import {
  useCompromissos,
  useConcluirOcorrencia,
} from "@/hooks/useCompromissos";
import { useGoogleBusyBlocks } from "@/hooks/useGoogleCalendar";
import { sincronizarGoogleAgora } from "@/lib/googleSync";
import { useAppSettings } from "@/hooks/useAppSettings";
import {
  useAplicarPlanejamentoClaude,
  useGerarPlanejamentoClaude,
  type PlanejamentoClaudeResponse,
  type TarefaPlanejamentoClaude,
} from "@/hooks/usePlanejamentoClaude";
import { useAuth } from "@/hooks/useAuth";
import { AgendarAcaoAvulsaModal } from "@/components/actions/AgendarAcaoAvulsaModal";
import { AgendarAcaoModal } from "@/components/planos/AgendarAcaoModal";
import { CapacidadeSemana } from "@/components/planos/CapacidadeSemana";
import {
  FilaSemanaPanel,
  GradeSemana,
  type BlocoGradeSemana,
  ProgressoPorMeta,
  RevisarSemanaPassada,
  SeloPrioridadeMaxima,
} from "@/components/planos/SemanaPremium";
import { Switch } from "@/components/ui/switch";
import {
  PlanejamentoClaudeModal,
  type PlanejamentoClaudeDraft,
} from "@/components/planos/PlanejamentoClaudeModal";
import { isoLocal } from "@/lib/hoje";
import { agruparPorSemanaDePrazo } from "@/lib/prazos";
import {
  execucoesEsperadasNaSemana,
  formatDuracao,
  formatTotalHoras,
  hhmm,
  horaFim,
  horarioEmMinutos,
  type Agendamento,
} from "@/lib/agenda";
import type { Tarefa } from "@/lib/metas";
import { getFrequencia, quantidadePorExecucao } from "@/lib/execucao";
import { toast } from "sonner";

import { capacidadePlanejavel } from "@/lib/capacidade";
import { emptyPlanningState, type PlanningState } from "@/lib/planejamento";
import {
  useMigrarPlanejamentoLocal,
  usePlanejamentoSemanal,
  useSalvarPlanejamentoSemanal,
} from "@/hooks/usePlanejamentoSemanal";

type PlanningTaskBase = {
  id: string;
  descricao: string;
  prazo: string | null;
  concluida: boolean;
  plano: string;
  area: string;
  meta: string | null;
  impacto: number;
  esforco: number;
  priorityScore: number;
};

type PlanPlanningTask = Tarefa &
  PlanningTaskBase & {
    origem: "plano";
  };

type StandalonePlanningTask = PlanningTaskBase & {
  origem: "avulsa";
  data_agendada: string | null;
  hora_inicio: string | null;
  duracao_minutos: number | null;
  action: ActionItem;
};

type PlanningTask = PlanPlanningTask | StandalonePlanningTask;

const QUADRANT_STYLE: Record<string, { color: string; soft: string }> = {
  "Fazer primeiro": {
    color: "#6D5043",
    soft: "#F3E9E1",
  },
  Planejar: {
    color: "#76574A",
    soft: "#F7ECE5",
  },
  Encaixar: {
    color: "#8B6B5B",
    soft: "#F7F7F8",
  },
  Reavaliar: {
    color: "#66666D",
    soft: "rgba(20,20,24,0.06)",
  },
};

const emptyState = emptyPlanningState;

const iso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const addDays = (date: Date, amount: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
};

const mondayOf = (date: Date) => {
  const start = new Date(date);
  const day = start.getDay();
  start.setDate(start.getDate() - day + (day === 0 ? -6 : 1));
  start.setHours(0, 0, 0, 0);
  return start;
};

/** No ritual de domingo, o alvo é a semana que começa no dia seguinte. */
const defaultPlanningWeek = (base = new Date()) => {
  const start = mondayOf(base);
  return base.getDay() === 0 ? addDays(start, 7) : start;
};

const weekLabel = (start: Date, end: Date) =>
  `${start.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
  })} a ${end.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })}`;

const scheduleLabel = (block: Agendamento) => {
  const date = new Date(`${block.data}T12:00:00`);
  const weekday = date
    .toLocaleDateString("pt-BR", { weekday: "short" })
    .replace(".", "");
  return `${weekday} ${date.getDate()} · ${hhmm(block.hora_inicio)} · ${formatDuracao(block.duracao_minutos)}`;
};

export default function WeeklyPlanningPage() {
  const { data: planos } = usePlanos();
  const { data: actions } = useActions();
  const { data: settings } = useAppSettings();
  const { user } = useAuth();
  const materializar = useMaterializarRecorrencias();
  const { data: execucoes = [] } = useExecucoes();
  const registrarExecucao = useRegistrarExecucao();
  const desfazerExecucao = useDesfazerExecucao();
  const toggleTarefa = useToggleTarefa();
  const toggleAction = useToggleAction();
  const concluirOcorrencia = useConcluirOcorrencia();
  const gerarPlanejamento = useGerarPlanejamentoClaude();
  const aplicarPlanejamento = useAplicarPlanejamentoClaude();

  const [step, setStep] = useState(1);
  const [weekStart, setWeekStart] = useState(() => defaultPlanningWeek());
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)),
    [weekStart],
  );
  const weekDates = useMemo(() => weekDays.map(iso), [weekDays]);
  const weekStartISO = weekDates[0];
  const weekEndISO = weekDates[6];
  const defaultWeekISO = useMemo(() => iso(defaultPlanningWeek()), []);
  const [state, setState] = useState<PlanningState>(emptyState);
  const migracaoPronta = useMigrarPlanejamentoLocal();
  const planejamentoSalvo = usePlanejamentoSemanal(weekStartISO);
  const salvarPlanejamento = useSalvarPlanejamentoSemanal();
  const semanaCarregada = useRef<string | null>(null);
  useEffect(() => {
    if (!migracaoPronta || !planejamentoSalvo.isFetched || planejamentoSalvo.isFetching) return;
    if (semanaCarregada.current === weekStartISO) return;
    semanaCarregada.current = weekStartISO;
    setState(planejamentoSalvo.data ?? emptyState());
  }, [migracaoPronta, planejamentoSalvo.isFetched, planejamentoSalvo.isFetching, planejamentoSalvo.data, weekStartISO]);
  const [agendarAvulsa, setAgendarAvulsa] = useState<ActionItem | null>(null);
  const [agendarPlano, setAgendarPlano] = useState<{
    task: PlanPlanningTask;
    block?: Agendamento;
  } | null>(null);
  const [claudeOpen, setClaudeOpen] = useState(false);
  const [claudeSuggestion, setClaudeSuggestion] =
    useState<PlanejamentoClaudeResponse | null>(null);

  const { data: agendamentos = [] } = useAgendamentos(weekStartISO, weekEndISO);
  // Agendamentos ja existentes nesta semana, agrupados por tarefa. Serve para
  // avisar no cartao que a tarefa ja tem bloco na agenda, sem impedir que ela
  // seja agendada de novo (ha tarefas que precisam de mais de um bloco).
  const agendamentosPorTarefa = useMemo(() => {
    const mapa = new Map<string, { data: string; hora_inicio: string }[]>();
    agendamentos.forEach((bloco) => {
      if (!bloco.tarefa_id) return;
      const lista = mapa.get(bloco.tarefa_id) ?? [];
      lista.push({ data: bloco.data, hora_inicio: bloco.hora_inicio });
      mapa.set(bloco.tarefa_id, lista);
    });
    return mapa;
  }, [agendamentos]);

  const { data: googleBusy = [], refetch: refetchGoogleBusy } = useGoogleBusyBlocks(
    weekStartISO,
    weekEndISO,
  );
  const { data: compromissos = [] } = useCompromissos(
    weekStartISO,
    weekEndISO,
  );

  useEffect(() => {
    setStep(1);
    setClaudeOpen(false);
    setClaudeSuggestion(null);

    gerarPlanejamento.reset();
    aplicarPlanejamento.reset();
    // As mutations são estáveis durante a troca da semana.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStartISO, defaultWeekISO]);

  const ownPlanTasks = useMemo(
    () =>
      (planos ?? []).flatMap((plano) =>
        plano.tarefas.filter((task) => task.responsavel_id === user?.id),
      ),
    [planos, user?.id],
  );

  const tasks = useMemo<PlanningTask[]>(() => {
    const planned = (planos ?? []).flatMap((plano) =>
      plano.tarefas
        .filter((task) => !task.concluida && task.responsavel_id === user?.id)
        .map((task): PlanPlanningTask => {
          const impacto = Number(task.impacto ?? 5);
          const esforco = Number(task.esforco ?? 5);
          return {
            ...task,
            origem: "plano",
            plano: plano.titulo,
            area: plano.meta?.area ?? "Pessoal",
            meta: plano.meta?.nome ?? null,
            impacto,
            esforco,
            priorityScore: actionScore({ impacto, esforco }),
          };
        }),
    );

    const standalone = (actions ?? [])
      .filter((action) => !action.concluida)
      .map((action): StandalonePlanningTask => ({
        id: action.id,
        descricao: action.descricao,
        prazo: action.prazo,
        concluida: action.concluida,
        origem: "avulsa",
        plano: "Ação avulsa",
        area: action.area,
        meta: null,
        impacto: Number(action.impacto),
        esforco: Number(action.esforco),
        priorityScore: actionScore(action),
        data_agendada: action.data_agendada,
        hora_inicio: action.hora_inicio,
        duracao_minutos: action.duracao_minutos,
        action,
      }));

    return [...planned, ...standalone].sort(
      (a, b) =>
        b.priorityScore - a.priorityScore ||
        (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999"),
    );
  }, [planos, actions, user?.id]);

  const hojeISO = isoLocal(new Date());
  // Primeiro sem olhar a agenda: rotina completa já sai aqui, e a consulta
  // fica só com as poucas que podem mesmo estar sem horário.
  const candidatas = useMemo(
    () => faltaAgendar(tasks, new Set(), hojeISO),
    [tasks, hojeISO],
  );
  const { data: tarefasComHorario } = useTarefasComHorario(
    candidatas.filter((t) => t.origem === "plano").map((t) => t.id),
    hojeISO,
  );
  const semHorario = useMemo(
    () =>
      tarefasComHorario
        ? faltaAgendar(candidatas, tarefasComHorario, hojeISO)
        : [],
    [candidatas, tarefasComHorario, hojeISO],
  );
  const [verTodasSemHorario, setVerTodasSemHorario] = useState(false);

  /**
   * A semana do prazo agrupa; a pontuação só ordena dentro do grupo. Antes a
   * ordem era só pontuação, e uma tarefa que vencia nesta semana podia cair
   * abaixo de outra sem prazo nenhum.
   */
  const gruposDePrazo = useMemo(
    () => agruparPorSemanaDePrazo(tasks, isoLocal(new Date())),
    [tasks],
  );
  /**
   * Grupos recolhíveis. Já vêm abertos os dois que exigem decisão agora —
   * atrasadas e a semana corrente —, e o resto fica fechado: com dezenas de
   * ações sem data, a página virava rolagem sem fim. O que o usuário abre ou
   * fecha sobrescreve esse padrão.
   */
  const [gruposAbertos, setGruposAbertos] = useState<Record<string, boolean>>({});
  const grupoAberto = (grupo: { chave: string; ehSemanaAtual: boolean }) =>
    gruposAbertos[grupo.chave] ??
    (grupo.chave === "atrasadas" || grupo.ehSemanaAtual);

  const recurringTasks = useMemo(
    () =>
      tasks.filter((task): task is PlanPlanningTask => task.origem === "plano"),
    [tasks],
  );
  const recurrenceSignature = recurringTasks
    .map(
      (task) =>
        `${task.id}:${task.frequencia}:${task.execucoes_planejadas}:${task.data_inicio}:${task.data_fim}:${task.horario_preferencial}:${task.duracao_minutos}:${(task.dias_semana ?? []).join(",")}`,
    )
    .join("|");

  useEffect(() => {
    if (!recurringTasks.length) return;
    materializar.mutate({ tarefas: recurringTasks, datas: weekDates });
    // A assinatura contém toda configuração que altera a recorrência.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekStartISO, recurrenceSignature]);

  const selectedTasks = state.acoesIds
    .map((id) => tasks.find((task) => task.id === id))
    .filter((task): task is PlanningTask => Boolean(task));

  const blocksByTask = useMemo(() => {
    const map = new Map<string, Agendamento[]>();
    agendamentos.forEach((block) => {
      const current = map.get(block.tarefa_id) ?? [];
      current.push(block);
      map.set(block.tarefa_id, current);
    });
    map.forEach((blocks) =>
      blocks.sort(
        (a, b) =>
          a.data.localeCompare(b.data) ||
          a.hora_inicio.localeCompare(b.hora_inicio),
      ),
    );
    return map;
  }, [agendamentos]);

  const scheduleStatus = (task: PlanningTask) => {
    const required =
      task.origem === "plano" ? execucoesEsperadasNaSemana(task, weekDates) : 1;
    const scheduled =
      task.origem === "plano"
        ? (blocksByTask.get(task.id)?.length ?? 0)
        : task.data_agendada &&
            task.hora_inicio &&
            task.duracao_minutos &&
            task.data_agendada >= weekStartISO &&
            task.data_agendada <= weekEndISO
          ? 1
          : 0;
    return {
      required,
      scheduled,
      missing: Math.max(0, required - scheduled),
      complete: scheduled >= required,
    };
  };

  const actionsWithoutSchedule = selectedTasks.filter(
    (task) => !scheduleStatus(task).complete,
  );
  const missingExecutions = selectedTasks.reduce(
    (total, task) => total + scheduleStatus(task).missing,
    0,
  );

  const claudeTasks: TarefaPlanejamentoClaude[] = tasks
    .filter((task) => !task.id.startsWith("local-"))
    .map((task) => ({
      id: task.id,
      origem: task.origem,
      descricao: task.descricao,
      area: task.area,
      plano: task.plano,
      meta: task.meta,
      impacto: task.impacto,
      esforco: task.esforco,
      priority_score: task.priorityScore,
      prazo: task.prazo,
      duracao_minutos: task.duracao_minutos ?? null,
      execucoes_faltantes: scheduleStatus(task).missing,
      horario_preferencial:
        task.origem === "plano" ? hhmm(task.horario_preferencial) || null : null,
      dias_semana:
        task.origem === "plano" ? (task.dias_semana ?? []) : [],
      // A função do Claude ainda distingue top/complementar no contrato dela;
      // o app não distingue mais, então toda escolhida vai como "complementar"
      // e a resposta é juntada de volta numa lista só.
      selecionada_como: state.acoesIds.includes(task.id) ? "complementar" : null,
    }));

  const tarefaGradePorId = new Map(
    (planos ?? []).flatMap((plano) =>
      plano.tarefas.map((task) => [
        task.id,
        {
          descricao: task.descricao,
          plano: plano.titulo,
          ordem: task.ordem,
          impacto: task.impacto,
          esforco: task.esforco,
          concluida: task.concluida,
          frequencia: getFrequencia(task),
          quantidade: quantidadePorExecucao(task),
        },
      ]),
    ),
  );
  const execucaoPorAgendamento = new Set(
    execucoes
      .filter((execucao) => execucao.agendamento_id)
      .map((execucao) => execucao.agendamento_id as string),
  );
  const busyBlocks: BlocoGradeSemana[] = [
    ...agendamentos.map((block) => {
      const task = tarefaGradePorId.get(block.tarefa_id);
      const concluido = execucaoPorAgendamento.has(block.id);
      return {
        id: block.id,
        data: block.data,
        inicio: hhmm(block.hora_inicio),
        fim: horaFim(hhmm(block.hora_inicio), block.duracao_minutos),
        titulo: task?.descricao ?? "Ação agendada",
        tipo: "acao" as const,
        origem: "plano" as const,
        plano: task?.plano ?? null,
        ordem: task?.ordem,
        impacto: task?.impacto,
        esforco: task?.esforco,
        duracaoMinutos: block.duracao_minutos,
        concluido,
        podeConcluir: true,
      };
    }),
    ...(actions ?? [])
      .filter(
        (action) =>
          action.data_agendada &&
          action.hora_inicio &&
          action.duracao_minutos &&
          action.data_agendada >= weekStartISO &&
          action.data_agendada <= weekEndISO,
      )
      .map((action) => ({
        id: action.id,
        data: action.data_agendada!,
        inicio: hhmm(action.hora_inicio),
        fim: horaFim(hhmm(action.hora_inicio), action.duracao_minutos!),
        titulo: action.descricao,
        tipo: "acao" as const,
        origem: "avulsa" as const,
        plano: "Ação avulsa",
        impacto: action.impacto,
        esforco: action.esforco,
        duracaoMinutos: action.duracao_minutos!,
        concluido: action.concluida,
        podeConcluir: true,
      })),
    ...compromissos.map((commitment) => ({
      id: commitment.id,
      data: commitment.data,
      inicio: hhmm(commitment.hora_inicio),
      fim: hhmm(commitment.hora_fim),
      titulo: commitment.titulo,
      tipo: "compromisso" as const,
      origem: "compromisso" as const,
      duracaoMinutos:
        horarioEmMinutos(hhmm(commitment.hora_fim)) -
        horarioEmMinutos(hhmm(commitment.hora_inicio)),
      concluido: commitment.concluido,
      podeConcluir: true,
    })),
    // Privacidade: do Google só importamos o intervalo ocupado, sem títulos.
    ...googleBusy.map((block) => ({
      id: block.id,
      data: block.data,
      inicio: hhmm(block.hora_inicio),
      fim: hhmm(block.hora_fim),
      titulo: "Ocupado no Google",
      tipo: "compromisso" as const,
      origem: "google" as const,
      concluido: false,
      podeConcluir: false,
    })),
  ];

  /** Concluir pelo painel da grade, reaproveitando as ações existentes. */
  const concluirItemGrade = async (item: BlocoGradeSemana) => {
    try {
      if (item.origem === "plano") {
        const block = agendamentos.find((b) => b.id === item.id);
        const task = block ? tarefaGradePorId.get(block.tarefa_id) : undefined;
        if (!block || !task) return;
        if (item.concluido) {
          await desfazerExecucao.mutateAsync({
            tarefaId: block.tarefa_id,
            agendamentoId: block.id,
          });
          if (task.frequencia === "unica" && task.concluida) {
            await toggleTarefa.mutateAsync({ id: block.tarefa_id, concluida: false });
          }
          toast.success("Tarefa desmarcada.");
          return;
        }
        await registrarExecucao.mutateAsync({
          tarefaId: block.tarefa_id,
          agendamentoId: block.id,
          quantidade: task.quantidade,
          data: block.data,
        });
        if (task.frequencia === "unica" && !task.concluida) {
          await toggleTarefa.mutateAsync({
            id: block.tarefa_id,
            concluida: true,
          });
        }
        toast.success("Execução registrada.");
      } else if (item.origem === "avulsa") {
        await toggleAction.mutateAsync({
          id: item.id,
          concluida: !item.concluido,
        });
      } else if (item.origem === "compromisso") {
        const commitment = compromissos.find((c) => c.id === item.id);
        if (!commitment) return;
        await concluirOcorrencia.mutateAsync({
          compromisso: commitment,
          concluido: !item.concluido,
        });
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível concluir este item.",
      );
    }
  };

  // Estado da semana para o topo e para a fila: horas ja ocupadas na agenda
  // contra a capacidade planejavel (70% da configurada, por dia).
  const capacidadeDiaria = capacidadePlanejavel(
    settings?.capacidade_diaria_minutos,
  );
  const minutosPorDia = weekDates.map((data) =>
    busyBlocks
      .filter((bloco) => bloco.data === data)
      .reduce(
        (total, bloco) =>
          total + Math.max(0, horarioEmMinutos(bloco.fim) - horarioEmMinutos(bloco.inicio)),
        0,
      ),
  );
  const minutosPlanejadosSemana = minutosPorDia.reduce((a, b) => a + b, 0);
  const minutosPlanejaveisSemana = capacidadeDiaria * 7;
  const dentroDos70 = minutosPorDia.every((minutos) => minutos <= capacidadeDiaria);

  const suggestedScheduleDate = (taskId: string) => {
    const blocks = blocksByTask.get(taskId) ?? [];
    if (blocks.length === 0) return weekStartISO;
    const lastDate = blocks[blocks.length - 1].data;
    const nextDate = iso(addDays(new Date(`${lastDate}T12:00:00`), 1));
    return nextDate <= weekEndISO ? nextDate : lastDate;
  };

  const completed =
    ownPlanTasks.filter((task) => task.concluida).length +
    (actions ?? []).filter((action) => action.concluida).length;
  const all = ownPlanTasks.length + (actions ?? []).length;
  const execution = all ? Math.round((completed / all) * 100) : 0;

  /** Põe ou tira a ação da semana. Sem teto: quem limita é a capacidade da
   *  agenda, cobrada na etapa seguinte, não um número fixo aqui. */
  const toggleAcao = (id: string) =>
    setState((current) => ({
      ...current,
      acoesIds: current.acoesIds.includes(id)
        ? current.acoesIds.filter((item) => item !== id)
        : [...current.acoesIds, id],
    }));

  const generateWithClaude = async () => {
    if (!claudeTasks.length) {
      toast.error(
        "Não há ações sincronizadas para o Claude planejar. Atualize a página ou crie uma ação primeiro.",
      );
      return;
    }

    // Sincroniza com o Google antes de planejar, para o Claude enxergar os
    // horários ocupados mais recentes (apenas data/hora, sem conteúdo).
    await sincronizarGoogleAgora();
    const { data: freshBusy } = await refetchGoogleBusy();
    const blocosOcupados = [
      ...busyBlocks.filter((b) => b.titulo !== "Ocupado no Google"),
      ...(freshBusy ?? []).map((block) => ({
        data: block.data,
        inicio: hhmm(block.hora_inicio),
        fim: hhmm(block.hora_fim),
        titulo: "Ocupado no Google",
        tipo: "compromisso" as const,
      })),
    ];

    gerarPlanejamento.reset();
    aplicarPlanejamento.reset();
    setClaudeSuggestion(null);
    setClaudeOpen(true);
    try {
      const suggestion = await gerarPlanejamento.mutateAsync({
        week_start: weekStartISO,
        week_end: weekEndISO,
        // Folga de 30%: o Claude planeja sobre 70% da capacidade diária.
        capacidade_diaria_minutos: capacidadePlanejavel(
          settings?.capacidade_diaria_minutos,
        ),
        revisao: {
          conquistas: state.wins,
          pendencias: state.pending,
          aprendizado: state.lesson,
          foco_atual: state.focus,
        },
        tarefas: claudeTasks,
        blocos_ocupados: blocosOcupados,
      });
      setClaudeSuggestion(suggestion);
    } catch {
      // A mensagem segura da Edge Function é exibida dentro do modal.
    }
  };

  const applyClaudePlan = async (draft: PlanejamentoClaudeDraft) => {
    const taskById = new Map(tasks.map((task) => [task.id, task]));
    const agenda = draft.agenda.flatMap((item) => {
      const task = taskById.get(item.task_id);
      return task
        ? [{ ...item, origem: task.origem }]
        : [];
    });

    try {
      await aplicarPlanejamento.mutateAsync({
        weekStart: weekStartISO,
        weekEnd: weekEndISO,
        agenda,
      });
      const validIds = new Set(tasks.map((task) => task.id));
      // A função ainda devolve as duas listas; aqui viram uma só.
      const acoesIds = [
        ...new Set([...draft.topIds, ...draft.complementaryIds]),
      ].filter((id) => validIds.has(id));
      const next: PlanningState = {
        ...state,
        focus: draft.focoSemana,
        acoesIds,
        savedAt: undefined,
      };
      await salvarPlanejamento.mutateAsync({ semanaInicio: weekStartISO, estado: next });
      setState(next);
      setClaudeOpen(false);
      setStep(3);
      toast.success(
        agenda.length > 0
          ? `${agenda.length} ${agenda.length === 1 ? "bloco adicionado" : "blocos adicionados"} ao planejamento. Revise antes de confirmar.`
          : "Prioridades organizadas. Revise os horários que ainda faltam.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível aplicar a proposta no calendário.",
      );
    }
  };

  /** Salva o ajuste da etapa Revisar sem confirmar a semana inteira. */
  const salvarAjuste = async () => {
    try {
      await salvarPlanejamento.mutateAsync({
        semanaInicio: weekStartISO,
        estado: state,
      });
      toast.success("Ajuste salvo para esta semana.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Não foi possível salvar o ajuste.",
      );
    }
  };

  const save = async () => {
    if (actionsWithoutSchedule.length > 0) {
      toast.error(
        `Ainda faltam ${missingExecutions} ${missingExecutions === 1 ? "execução" : "execuções"} no calendário.`,
      );
      return;
    }
    const next = { ...state, savedAt: new Date().toISOString() };
    try {
      await salvarPlanejamento.mutateAsync({ semanaInicio: weekStartISO, estado: next });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar o planejamento.");
      return;
    }
    setState(next);
    toast.success("Planejamento salvo e horários enviados ao calendário");
    setStep(4);
  };

  const periodoLabel = `${weekDays[0].toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
  })} a ${weekDays[6].toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
  })}`;
  const instrucaoEtapa =
    step === 1
      ? "olhe os números, responda as 3 perguntas e clique em Continuar."
      : step === 2
        ? "ative as ações que mais mexem nas suas metas, alto impacto e baixo esforço primeiro. Depois clique em Continuar."
        : step === 3
          ? "reserve o horário de cada ação escolhida e confirme a semana. A prioridade de cada dia você escolhe na aba Hoje."
          : "semana confirmada. A prioridade de cada dia você escolhe na aba Hoje, na manhã do dia.";

  return (
    <AppShell>
      <div className="semana-premium mx-auto max-w-[1180px] space-y-4">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="semana-mono text-[12px] uppercase tracking-[0.14em] text-[#4A4A50]">
              {periodoLabel}
            </div>
            <h1 className="semana-title mt-1.5 text-[22px] leading-none sm:text-[24px]">
              Semana
            </h1>
          </div>
          <nav
            aria-label="Etapas do planejamento da semana"
            className="flex flex-wrap gap-1 rounded-[12px] border border-[rgba(20,20,24,0.12)] bg-white/60 p-1"
          >
            {[
              { number: 1, label: "1. Revisar" },
              { number: 2, label: "2. Escolher" },
              { number: 3, label: "3. Agendar" },
              { number: 4, label: "4. Confirmar" },
            ].map((etapa) => {
              const active = step === etapa.number;
              const clicavel = etapa.number < 4;
              return (
                <button
                  key={etapa.number}
                  type="button"
                  disabled={!clicavel}
                  aria-current={active ? "step" : undefined}
                  onClick={() => clicavel && setStep(etapa.number)}
                  className={`flex min-h-11 sm:h-auto sm:min-h-9 items-center rounded-[8px] px-4 text-[12px] transition ${
                    active
                      ? "bg-[#1C1C1E] font-bold text-white"
                      : clicavel
                        ? "text-[#4A4A50] hover:bg-[#F7ECE5]"
                        : "cursor-default text-[#66666D]"
                  }`}
                >
                  {etapa.label}
                </button>
              );
            })}
          </nav>
        </header>

        <div className="rounded-[16px] bg-[#F7ECE5] px-4 py-2.5 text-[12px] leading-relaxed">
          <strong>O que fazer nesta tela:</strong> {instrucaoEtapa}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <WeekSelector
            start={weekDays[0]}
            end={weekDays[6]}
            onPrevious={() => setWeekStart((current) => addDays(current, -7))}
            onNext={() => setWeekStart((current) => addDays(current, 7))}
            onDefault={() => setWeekStart(defaultPlanningWeek())}
          />
          <Button asChild size="sm" variant="outline" className="min-h-11 sm:h-auto sm:min-h-9 rounded-[10px] border-[rgba(20,20,24,0.16)] bg-white text-[12px] font-bold text-[#1C1C1E] hover:bg-[#F7ECE5]">
            <Link to="/planos">Planos e tarefas</Link>
          </Button>
          <Button asChild size="sm" variant="outline" className="min-h-11 sm:h-auto sm:min-h-9 rounded-[10px] border-[rgba(20,20,24,0.16)] bg-white text-[12px] font-bold text-[#1C1C1E] hover:bg-[#F7ECE5]">
            <Link to="/calendario">Calendário</Link>
          </Button>
          <Button asChild size="sm" variant="outline" className="min-h-11 sm:h-auto sm:min-h-9 rounded-[10px] border-[rgba(20,20,24,0.16)] bg-white text-[12px] font-bold text-[#1C1C1E] hover:bg-[#F7ECE5]">
            <Link to="/acoes">Urgentes fora da meta</Link>
          </Button>
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-4">
              {[
                {
                  label: "Ações feitas",
                  valor: `${completed} de ${all}`,
                  nota: `${execution}% do total de ações.`,
                },
                {
                  label: "Escolhidas para a semana",
                  valor: String(state.acoesIds.length),
                  nota:
                    state.acoesIds.length === 0
                      ? "Você escolhe na etapa 2."
                      : `${formatTotalHoras(minutosPlanejadosSemana)} planejadas na agenda.`,
                },
                {
                  label: "Capacidade da semana",
                  valor: dentroDos70 ? "Dentro" : "Acima",
                  nota: dentroDos70
                    ? "Dentro dos 70% em todos os dias."
                    : "Acima dos 70% em algum dia.",
                },
              ].map((card) => (
                <div
                  key={card.label}
                  className="semana-card min-w-[200px] flex-1 p-4"
                >
                  <div className="text-[12px] font-bold">{card.label}</div>
                  <div className="semana-title mt-1.5 text-[24px] leading-none">
                    {card.valor}
                  </div>
                  <div className="mt-1 text-[12px] leading-relaxed text-[#66666D]">
                    {card.nota}
                  </div>
                </div>
              ))}
            </div>

            <Panel
              icon={<RotateCcw className="h-5 w-5" strokeWidth={1.7} />}
              title="Semana passada"
              subtitle="Blocos planejados executados e o que ficou para trás."
            >
              <RevisarSemanaPassada weekStart={weekStart} />
            </Panel>

            <div>
              <h2 className="semana-title mb-3 text-[17px] leading-tight">
                Progresso por meta
              </h2>
              <ProgressoPorMeta />
            </div>

            <Panel
              icon={<ClipboardCheck className="h-5 w-5" strokeWidth={1.7} />}
              title="3 perguntas antes de seguir"
              subtitle="Responda curto. Um ajuste só, sem sobrecarga."
            >
              <div className="space-y-3">
                <Field
                  label="O que funcionou?"
                  value={state.wins}
                  onChange={(wins) => setState({ ...state, wins })}
                  placeholder="Resultados, entregas e avanços..."
                />
                <Field
                  label="O que travou, e por quê?"
                  value={state.pending}
                  onChange={(pending) => setState({ ...state, pending })}
                  placeholder="Pendências, bloqueios e decisões..."
                />
                <Field
                  label="Qual é o único ajuste desta semana?"
                  value={state.lesson}
                  onChange={(lesson) => setState({ ...state, lesson })}
                  placeholder="O que você fará diferente nesta semana?"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 sm:h-auto sm:min-h-9 w-full rounded-[10px] border-[rgba(20,20,24,0.16)] bg-white text-[12px] font-bold text-[#1C1C1E] hover:bg-[#F7ECE5]"
                  disabled={salvarPlanejamento.isPending}
                  onClick={() => void salvarAjuste()}
                >
                  <Save className="mr-2 h-4 w-4" />
                  Salvar ajuste
                </Button>
              </div>
            </Panel>
            <Next label="Continuar para Escolher" onClick={() => setStep(2)} />
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <section className="semana-card overflow-hidden p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] [&>svg]:h-4 [&>svg]:w-4 bg-[rgba(122,92,77,0.13)] text-[#76574A]">
                    <Sparkles className="h-5 w-5" strokeWidth={1.7} />
                  </div>
                  <div>
                    <h2 className="text-[13px] font-bold">
                      Não sabe por onde começar?
                    </h2>
                    <p className="mt-1 max-w-2xl text-[12px] text-[#4A4A50]">
                      O Claude sugere a semana cruzando impacto × esforço,
                      prazos, recorrências, duração e a agenda já ocupada.
                      Você revisa tudo antes de aplicar.
                    </p>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      Somente os dados necessários desta semana são enviados à
                      Anthropic.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  className="semana-primary text-[12px] min-h-11 sm:h-auto sm:min-h-9 shrink-0 rounded-[12px]"
                  onClick={generateWithClaude}
                  disabled={gerarPlanejamento.isPending || claudeTasks.length === 0}
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  {gerarPlanejamento.isPending
                    ? "Analisando…"
                    : "Montar com Claude"}
                </Button>
              </div>
            </section>

            {tarefasComHorario && tasks.length > 0 && (
              <section>
                <h2 className="semana-title text-[17px] leading-tight">
                  Falta agendar{semHorario.length > 0 && ` (${semHorario.length})`}
                </h2>
                <p className="mt-1 text-[12px] text-[#66666D]">
                  {semHorario.length > 0
                    ? "Ações que ainda não têm dia e hora. Prazo mais próximo primeiro."
                    : "Tudo já tem dia e hora."}
                </p>
                {semHorario.length > 0 && (
                  <ul className="mt-2 space-y-1.5">
                    {(verTodasSemHorario ? semHorario : semHorario.slice(0, 3)).map(
                      (task) => (
                        <li
                          key={`falta-${task.id}`}
                          className="semana-card-soft flex flex-wrap items-center gap-3 px-3.5 py-2.5"
                        >
                          <div className="min-w-[180px] flex-1">
                            <div className="text-[12px] font-bold leading-snug">
                              {task.descricao}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#4A4A50]">
                              <span>
                                {task.area} · {task.plano}
                                {task.prazo &&
                                  ` · prazo ${new Date(`${task.prazo}T12:00:00`).toLocaleDateString("pt-BR")}`}
                              </span>
                              {task.impacto >= 6 && task.esforco <= 5 && (
                                <SeloPrioridadeMaxima />
                              )}
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            className="min-h-11 sm:h-auto sm:min-h-9 shrink-0 rounded-[10px] border-[rgba(20,20,24,0.16)] bg-white px-3 text-[12px] font-bold text-[#1C1C1E] hover:bg-[#F7ECE5]"
                            onClick={() =>
                              task.origem === "avulsa"
                                ? setAgendarAvulsa(task.action)
                                : setAgendarPlano({ task })
                            }
                          >
                            <CalendarClock className="mr-1.5 h-3.5 w-3.5" />
                            Agendar
                          </Button>
                        </li>
                      ),
                    )}
                  </ul>
                )}
                {semHorario.length > 3 && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="mt-1 min-h-11 px-2 text-[12px] font-bold text-[#76574A] hover:bg-[#F7ECE5] hover:text-[#76574A] sm:h-auto sm:min-h-9"
                    onClick={() => setVerTodasSemHorario((v) => !v)}
                  >
                    {verTodasSemHorario ? "Mostrar só 3" : `Ver todas as ${semHorario.length}`}
                  </Button>
                )}
              </section>
            )}

            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
            <Panel
              icon={<Target className="h-5 w-5" strokeWidth={1.7} />}
              title="Escolha o que entra na semana"
              subtitle="Ative o que entra na semana. Alto impacto e baixo esforço primeiro."
            >
              <div className="mb-4 rounded-xl border bg-card p-4">
                <div className="flex items-center gap-2 text-[12px] font-semibold">
                  <Check className="h-4 w-4" />
                  {state.acoesIds.length}{" "}
                  {state.acoesIds.length === 1
                    ? "ação na semana"
                    : "ações na semana"}
                </div>
                <p className="mt-1 text-[12px] text-[#66666D]">
                  Sem teto de quantidade: quem limita é o tempo livre da agenda,
                  cobrado na etapa seguinte. A prioridade de cada dia você
                  escolhe na aba Hoje, na manhã do dia.
                </p>
              </div>
              <div className="space-y-3">
                {gruposDePrazo.map((grupo) => {
                  const aberto = grupoAberto(grupo);
                  const escolhidasNoGrupo = grupo.tarefas.filter((t) =>
                    state.acoesIds.includes(t.id),
                  ).length;
                  return (
                  <div key={grupo.chave}>
                    <button
                      type="button"
                      aria-expanded={aberto}
                      onClick={() =>
                        setGruposAbertos((atual) => ({
                          ...atual,
                          [grupo.chave]: !aberto,
                        }))
                      }
                      className="mb-2 flex w-full items-baseline justify-between gap-2 border-b pb-1.5 text-left hover:border-[rgba(122,92,77,0.45)]"
                    >
                      <span className="flex items-center gap-1.5">
                        <ChevronRight
                          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${aberto ? "rotate-90" : ""}`}
                        />
                        <span
                          className={`text-[12px] font-semibold ${
                            grupo.chave === "atrasadas"
                              ? "text-[#76574A]"
                              : ""
                          }`}
                        >
                          {grupo.titulo}
                        </span>
                      </span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {escolhidasNoGrupo > 0 && (
                          <span className="mr-2 font-semibold text-[#76574A]">
                            {escolhidasNoGrupo} na semana
                          </span>
                        )}
                        {grupo.tarefas.length}{" "}
                        {grupo.tarefas.length === 1 ? "ação" : "ações"}
                      </span>
                    </button>
                    {aberto && (
                    <div className="space-y-2">
                {grupo.tarefas.map((task, index) => {
                  const escolhida = state.acoesIds.includes(task.id);
                  const expectedBlocks = scheduleStatus(task).required;
                  const quadrant = actionQuadrant(task);
                  const style = QUADRANT_STYLE[quadrant];
                  const prioridadeMaxima = task.impacto >= 6 && task.esforco <= 5;
                  return (
                    <div
                      key={task.id}
                      className={`semana-card-soft px-[18px] py-3.5 text-left transition ${
                        prioridadeMaxima ? "semana-prioridade" : ""
                      } ${escolhida ? "bg-[#FDFBF9]" : "bg-white"}`}
                    >
                      <div className="flex flex-wrap items-start gap-3">
                        <span
                          aria-hidden="true"
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] [&>svg]:h-4 [&>svg]:w-4 bg-[rgba(122,92,77,0.13)] text-[#76574A]"
                        >
                          <Target className="h-[22px] w-[22px]" strokeWidth={1.7} />
                        </span>
                        <div className="min-w-[180px] flex-1">
                          <div className="text-[12px] font-bold leading-snug">
                            {task.descricao}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#66666D]">
                            <span className="rounded-full bg-[#F3E9E1] px-2.5 py-1 font-semibold text-[#76574A]">
                              {task.area}
                            </span>
                            <span>{task.plano}</span>
                            <span
                              className="rounded-full px-2.5 py-1 font-semibold"
                              style={{ color: style.color, background: style.soft }}
                            >
                              {quadrant}
                            </span>
                          </div>
                          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[10px] font-semibold">
                            {prioridadeMaxima && <SeloPrioridadeMaxima />}
                            {expectedBlocks > 1 && (
                              <span className="rounded-full bg-[#F3E9E1] px-2.5 py-1 text-[#76574A]">
                                {expectedBlocks} blocos nesta semana
                              </span>
                            )}
                            {(() => {
                              const blocos = agendamentosPorTarefa.get(task.id);
                              if (!blocos || blocos.length === 0) return null;
                              const rotulos = blocos.map((bloco) => {
                                const dia = new Date(
                                  `${bloco.data}T12:00:00`,
                                ).toLocaleDateString("pt-BR", {
                                  weekday: "short",
                                  day: "2-digit",
                                });
                                return `${dia} ${bloco.hora_inicio.slice(0, 5)}`;
                              });
                              return (
                                <span className="rounded-full bg-[#F3E9E1] px-2.5 py-1 text-[#76574A]">
                                  Já na agenda: {rotulos.join(" · ")}
                                </span>
                              );
                            })()}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-start gap-3">
                          <span className="text-center">
                            <span className="semana-mono block text-[10px] uppercase tracking-[0.12em] text-[#66666D]">
                              Impacto
                            </span>
                            <span className="semana-mono mt-1 block text-[16px] leading-none text-[#76574A]">
                              {task.impacto}
                            </span>
                          </span>
                          <span className="text-center">
                            <span className="semana-mono block text-[10px] uppercase tracking-[0.12em] text-[#66666D]">
                              Esforço
                            </span>
                            <span className="semana-mono mt-1 block text-[16px] leading-none text-[#76574A]">
                              {task.esforco}
                            </span>
                          </span>
                          <span className="flex min-h-11 sm:h-auto sm:min-h-9 flex-col items-center gap-1.5">
                            <span className="semana-mono text-[10px] uppercase tracking-[0.12em] text-[#66666D]">
                              Entrar na semana
                            </span>
                            <Switch
                              checked={escolhida}
                              onCheckedChange={() => toggleAcao(task.id)}
                              aria-label={`Entrar na semana: ${task.descricao}`}
                              className="semana-switch h-7 w-12 [&>span]:h-6 [&>span]:w-6 [&>span]:data-[state=checked]:translate-x-5"
                            />
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                    </div>
                    )}
                  </div>
                  );
                })}
              </div>
            </Panel>
            <FilaSemanaPanel
              tarefas={selectedTasks}
              minutosPlanejados={minutosPlanejadosSemana}
              minutosPlanejaveis={minutosPlanejaveisSemana}
              dentroDos70={dentroDos70}
            />
            </div>
            <Panel
              icon={<Target className="h-5 w-5" />}
              title="Matriz impacto × esforço"
              subtitle="O gráfico reúne ações dos seus planos e ações avulsas. Quanto mais acima e à esquerda, maior a prioridade."
            >
              {tasks.length === 0 ? (
                <div className="rounded-xl border border-dashed p-5 text-center text-[12px] text-muted-foreground">
                  Crie ações e informe impacto e esforço para montar o ranking.
                </div>
              ) : (
                <ImpactMatrix
                  tasks={tasks}
                  escolhidasIds={state.acoesIds}
                  onToggle={toggleAcao}
                />
              )}
            </Panel>

            <Next
              label="Continuar para Agendar"
              disabled={selectedTasks.length === 0}
              onClick={() => setStep(3)}
            />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <section className="semana-card p-4">
              <div className="semana-mono text-[11px] uppercase tracking-[0.18em] text-[#66666D]">
                {actionsWithoutSchedule.length === 0
                  ? "Tudo agendado"
                  : `Falta agendar ${actionsWithoutSchedule.length} ${actionsWithoutSchedule.length === 1 ? "ação" : "ações"}`}
              </div>
              <h2 className="semana-title mt-2 text-[17px] leading-tight">
                {actionsWithoutSchedule.length === 0
                  ? "Cada ação escolhida já tem horário."
                  : actionsWithoutSchedule[0].descricao}
              </h2>
              <p className="mt-1 text-[12px] text-[#4A4A50]">
                {actionsWithoutSchedule.length === 0
                  ? "Confira a grade e a capacidade abaixo, defina a intenção e confirme."
                  : "Reserve o horário dela na lista abaixo. Sem bloco no calendário, a confirmação fica bloqueada."}
              </p>
            </section>
            <Panel
              icon={<CalendarDays className="h-5 w-5" strokeWidth={1.7} />}
              title="Grade da semana"
              subtitle="O espaço em branco é o seu tempo livre. Toque em um bloco para ver o que tem dentro."
            >
              <GradeSemana
                dias={weekDays}
                blocos={busyBlocks}
                limiteDiario={Math.round(minutosPlanejaveisSemana / 7)}
                onConcluirItem={(item) => void concluirItemGrade(item)}
              />
            </Panel>

            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
              <Panel
                icon={<ClipboardCheck className="h-5 w-5" strokeWidth={1.7} />}
                title="Sua semana já está cheia?"
                subtitle={`Tempo planejado entre ${weekLabel(weekDays[0], weekDays[6])}.`}
              >
                <CapacidadeSemana inicioSemana={weekStartISO} />
              </Panel>
              <FilaSemanaPanel
                tarefas={selectedTasks}
                minutosPlanejados={minutosPlanejadosSemana}
                minutosPlanejaveis={minutosPlanejaveisSemana}
                dentroDos70={dentroDos70}
              />
            </div>

            <Panel
              icon={<CalendarClock className="h-5 w-5" strokeWidth={1.7} />}
              title="Reserve os horários da semana"
              subtitle="Cada ação escolhida precisa ter pelo menos um bloco no calendário. É esta cobrança que impede a semana de virar lista de desejos."
            >
              <div className="space-y-4">
                {/* Um grupo só: a divisão top/complementar saiu junto com as
                    3 prioridades da semana. A cobrança continua idêntica —
                    vale para toda ação escolhida. */}
                {[{ title: "Ações da semana", tasks: selectedTasks }]
                  .filter((group) => group.tasks.length > 0)
                  .map((group) => (
                    <div key={group.title}>
                      <div className="space-y-3">
                        {group.tasks.map((task, index) => {
                          const status = scheduleStatus(task);
                          const scheduled = status.complete;
                          const blocks =
                            task.origem === "plano"
                              ? (blocksByTask.get(task.id) ?? [])
                              : [];
                          return (
                            <div
                              key={task.id}
                              className={`semana-card-soft p-4 ${
                                scheduled ? "bg-[#FDFBF9]" : "semana-prioridade bg-white"
                              }`}
                            >
                              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                <div className="flex min-w-0 gap-3">
                                  <span className="semana-mono text-[13px] text-[#76574A]">
                                    {String(index + 1).padStart(2, "0")}
                                  </span>
                                  <div>
                                    <div className="text-[12px] font-semibold">
                                      {task.descricao}
                                    </div>
                                    <div className="mt-1 text-[11px] text-muted-foreground">
                                      {task.plano} · {actionQuadrant(task)}
                                    </div>
                                    <div
                                      className={`mt-2 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold ${
                                        status.complete
                                          ? "bg-[#F3E9E1] text-[#76574A]"
                                          : "bg-[#F7F7F8] text-[#76574A]"
                                      }`}
                                    >
                                      {status.complete && (
                                        <Check className="h-3 w-3" />
                                      )}
                                      {status.scheduled} de {status.required}{" "}
                                      {status.required === 1
                                        ? "execução agendada"
                                        : "execuções agendadas"}
                                    </div>
                                  </div>
                                </div>

                                {task.origem === "avulsa" && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    className={`min-h-11 sm:h-auto sm:min-h-9 rounded-[12px] ${scheduled ? "border-[rgba(122,92,77,0.4)] text-[#76574A] hover:bg-[#F7ECE5] hover:text-[#76574A]" : "semana-primary"}`}
                                    variant={scheduled ? "outline" : "default"}
                                    onClick={() =>
                                      setAgendarAvulsa(task.action)
                                    }
                                  >
                                    <CalendarClock className="mr-1.5 h-3.5 w-3.5" />
                                    {scheduled
                                      ? "Alterar horário"
                                      : "Definir dia e horário"}
                                  </Button>
                                )}

                                {task.origem === "plano" &&
                                  status.missing > 0 && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      className={`min-h-11 sm:h-auto sm:min-h-9 rounded-[12px] ${blocks.length > 0 ? "border-[rgba(122,92,77,0.4)] text-[#76574A] hover:bg-[#F7ECE5] hover:text-[#76574A]" : "semana-primary"}`}
                                      variant={
                                        blocks.length > 0
                                          ? "outline"
                                          : "default"
                                      }
                                      onClick={() => setAgendarPlano({ task })}
                                    >
                                      <CalendarClock className="mr-1.5 h-3.5 w-3.5" />
                                      {blocks.length === 0
                                        ? "Agendar 1ª execução"
                                        : `Agendar próxima · faltam ${status.missing}`}
                                    </Button>
                                  )}
                              </div>

                              {task.origem === "avulsa" && scheduled && (
                                <div className="mt-3 rounded-lg bg-background/80 px-3 py-2 text-[11px] font-medium">
                                  {new Date(
                                    `${task.data_agendada}T12:00:00`,
                                  ).toLocaleDateString("pt-BR", {
                                    weekday: "short",
                                    day: "2-digit",
                                    month: "2-digit",
                                  })}{" "}
                                  às {hhmm(task.hora_inicio)} ·{" "}
                                  {formatDuracao(task.duracao_minutos)}
                                </div>
                              )}

                              {task.origem === "plano" && blocks.length > 0 && (
                                <div className="mt-3 flex flex-wrap gap-2">
                                  {blocks.map((block) => (
                                    <button
                                      key={block.id}
                                      type="button"
                                      onClick={() =>
                                        setAgendarPlano({ task, block })
                                      }
                                      className="min-h-11 sm:h-auto sm:min-h-9 rounded-[10px] border border-[rgba(20,20,24,0.12)] bg-white px-3 py-2 text-left text-[12px] font-medium transition hover:border-[rgba(122,92,77,0.55)]"
                                      title="Clique para ajustar este horário"
                                    >
                                      {scheduleLabel(block)}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
              </div>

              {actionsWithoutSchedule.length > 0 && (
                <div className="mt-4 rounded-[12px] border border-[rgba(139,107,91,0.45)] bg-[#F7ECE5] p-3 text-[12px] text-[#76574A]">
                  Ainda faltam {missingExecutions}{" "}
                  {missingExecutions === 1 ? "execução" : "execuções"} no
                  calendário. Defina os blocos acima para liberar a confirmação.
                </div>
              )}
            </Panel>

            <Panel
              icon={<ClipboardCheck className="h-5 w-5" strokeWidth={1.7} />}
              title="Defina a intenção da semana"
              subtitle="Uma frase clara para orientar suas decisões."
            >
              <Field
                label="Ao final desta semana, o que precisa estar diferente?"
                value={state.focus}
                onChange={(focus) => setState({ ...state, focus })}
                placeholder="Ex.: campanha publicada, módulo gravado e três treinos concluídos."
              />
            </Panel>

            <Button
              onClick={save}
              className="semana-primary min-h-11 w-full rounded-[12px] text-[12px] font-bold"
              disabled={
                !state.focus.trim() || actionsWithoutSchedule.length > 0
              }
            >
              <Save className="mr-2 h-4 w-4" />
              Confirmar semana
            </Button>
          </div>
        )}

        {step === 4 && (
          <div className="semana-card flex flex-col items-center p-10 text-center">
            <div className="grid h-14 w-14 place-items-center rounded-full bg-[#F3E9E1] text-[#76574A]">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 className="semana-title mt-4 text-[17px] leading-tight">
              Semana planejada e agendada
            </h2>
            <p className="mt-2 max-w-lg text-[12px] text-muted-foreground">
              Você escolheu {selectedTasks.length}{" "}
              {selectedTasks.length === 1 ? "ação" : "ações"} para{" "}
              {weekLabel(weekDays[0], weekDays[6])}. Todas possuem horário
              protegido no calendário.
            </p>
            <div className="mt-4 w-full max-w-xl rounded-[16px] bg-[#F7F7F8] p-4 text-left">
              <div className="semana-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#76574A]">
                Foco da semana
              </div>
              <p className="mt-2 text-[12px] font-medium">{state.focus}</p>
            </div>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button variant="outline" className="min-h-11 sm:h-auto sm:min-h-9 rounded-[10px] border-[rgba(20,20,24,0.16)] bg-white text-[12px] font-bold text-[#1C1C1E] hover:bg-[#F7ECE5]" onClick={() => setStep(1)}>
                Revisar planejamento
              </Button>
              <Button asChild className="semana-primary text-[12px] min-h-11 sm:h-auto sm:min-h-9 rounded-[12px]">
                <Link to={`/calendario?semana=${weekStartISO}`}>
                  <CalendarDays className="mr-2 h-4 w-4" />
                  Abrir calendário desta semana
                </Link>
              </Button>
            </div>
          </div>
        )}

        <PlanejamentoClaudeModal
          open={claudeOpen}
          onOpenChange={setClaudeOpen}
          loading={gerarPlanejamento.isPending}
          applying={aplicarPlanejamento.isPending}
          error={
            gerarPlanejamento.error instanceof Error
              ? gerarPlanejamento.error.message
              : null
          }
          suggestion={claudeSuggestion}
          tasks={claudeTasks}
          weekStart={weekStartISO}
          weekEnd={weekEndISO}
          onRetry={() => void generateWithClaude()}
          onConfirm={(draft) => void applyClaudePlan(draft)}
        />

        <AgendarAcaoAvulsaModal
          open={!!agendarAvulsa}
          onOpenChange={(value) => !value && setAgendarAvulsa(null)}
          action={agendarAvulsa}
          dataInicial={weekStartISO}
          dataMin={weekStartISO}
          dataMax={weekEndISO}
        />
        <AgendarAcaoModal
          open={!!agendarPlano}
          onOpenChange={(value) => !value && setAgendarPlano(null)}
          tarefa={agendarPlano?.task ?? null}
          dataInicial={
            agendarPlano?.block?.data ??
            (agendarPlano
              ? suggestedScheduleDate(agendarPlano.task.id)
              : weekStartISO)
          }
          dataMin={weekStartISO}
          dataMax={weekEndISO}
          agendamentoId={agendarPlano?.block?.id}
          horaInicial={agendarPlano?.block?.hora_inicio}
          duracaoInicial={agendarPlano?.block?.duracao_minutos}
          agendadasNaSemana={
            agendarPlano ? scheduleStatus(agendarPlano.task).scheduled : 0
          }
          execucoesNecessarias={
            agendarPlano ? scheduleStatus(agendarPlano.task).required : 1
          }
        />
      </div>
    </AppShell>
  );
}

function WeekSelector({
  start,
  end,
  onPrevious,
  onNext,
  onDefault,
}: {
  start: Date;
  end: Date;
  onPrevious: () => void;
  onNext: () => void;
  onDefault: () => void;
}) {
  return (
    <section
      aria-label="Semana que está sendo planejada"
      className="flex flex-wrap items-center gap-1"
    >
      <span className="semana-mono mr-1 text-[11px] uppercase tracking-[0.12em] text-[#66666D]">
        {weekLabel(start, end)}
      </span>
      <Button
        size="icon"
        variant="outline"
        aria-label="Semana anterior"
        className="h-11 w-11 sm:h-9 sm:w-9 rounded-[10px] border-[rgba(20,20,24,0.16)] bg-white text-[#1C1C1E] hover:bg-[#F7ECE5]"
        onClick={onPrevious}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <Button
        variant="outline"
        className="min-h-11 sm:h-auto sm:min-h-9 rounded-[10px] border-[rgba(20,20,24,0.16)] bg-white text-[12px] font-bold text-[#1C1C1E] hover:bg-[#F7ECE5]"
        onClick={onDefault}
      >
        Semana de referência
      </Button>
      <Button
        size="icon"
        variant="outline"
        aria-label="Próxima semana"
        className="h-11 w-11 sm:h-9 sm:w-9 rounded-[10px] border-[rgba(20,20,24,0.16)] bg-white text-[#1C1C1E] hover:bg-[#F7ECE5]"
        onClick={onNext}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </section>
  );
}

function ImpactMatrix({
  tasks,
  escolhidasIds,
  onToggle,
}: {
  tasks: PlanningTask[];
  escolhidasIds: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div>
      <div className="relative h-[390px] overflow-hidden rounded-[16px] border border-[rgba(20,20,24,0.09)] bg-[#F7F7F8]">
        <div className="absolute inset-x-1/2 inset-y-0 w-px bg-border" />
        <div className="absolute inset-y-1/2 inset-x-0 h-px bg-border" />
        <QuadrantLabel
          label="FAZER PRIMEIRO"
          className="left-4 top-4"
          color="#6D5043"
        />
        <QuadrantLabel
          label="PLANEJAR"
          className="right-4 top-4"
          color="#76574A"
        />
        <QuadrantLabel
          label="ENCAIXAR"
          className="bottom-4 left-4"
          color="#8B6B5B"
        />
        <QuadrantLabel
          label="REAVALIAR"
          className="bottom-4 right-4"
          color="#66666D"
        />
        <span className="absolute left-2 top-1/2 -translate-y-1/2 -rotate-90 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          Impacto →
        </span>
        <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          Esforço →
        </span>

        {tasks.map((task, index) => {
          const escolhida = escolhidasIds.includes(task.id);
          const quadrant = actionQuadrant(task);
          const style = QUADRANT_STYLE[quadrant];
          return (
            <button
              key={task.id}
              type="button"
              aria-pressed={escolhida}
              aria-label={`${task.descricao}. Impacto ${task.impacto}, esforço ${task.esforco}, ${quadrant}${escolhida ? ", na semana" : ""}`}
              title={`${task.descricao} · impacto ${task.impacto} · esforço ${task.esforco} · ${quadrant}${escolhida ? " · na semana" : ""}`}
              onClick={() => onToggle(task.id)}
              className={`absolute flex h-9 w-9 -translate-x-1/2 translate-y-1/2 items-center justify-center rounded-full border-2 text-[11px] font-bold text-white shadow-lg transition hover:z-20 hover:scale-125 ${
                escolhida
                  ? "z-10 scale-110 border-[#1C1C1E] ring-4 ring-[rgba(139,107,91,0.35)]"
                  : "border-white"
              }`}
              style={{
                left: `${6 + task.esforco * 8.8}%`,
                bottom: `${5 + task.impacto * 8.8}%`,
                background: style.color,
              }}
            >
              {index + 1}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[12px] text-[#66666D]">
        Clique nos pontos para pôr ou tirar a ação da semana. Marrom escuro indica alto impacto com menor esforço.
      </p>
    </div>
  );
}

function QuadrantLabel({
  label,
  className,
  color,
}: {
  label: string;
  className: string;
  color: string;
}) {
  return (
    <span
      className={`absolute text-[10px] font-bold tracking-[0.14em] ${className}`}
      style={{ color }}
    >
      {label}
    </span>
  );
}

function Panel({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className="semana-card p-4">
      <div className="mb-3 flex items-start gap-4">
        <span
          aria-hidden="true"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] [&>svg]:h-4 [&>svg]:w-4 bg-[rgba(122,92,77,0.13)] text-[#76574A]"
        >
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="semana-title text-[17px] leading-tight">{title}</h2>
          <p className="mt-1 text-[12px] text-[#66666D]">{subtitle}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-[12px] font-bold">{label}</span>
      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="min-h-[56px] resize-y rounded-[10px] border-[rgba(20,20,24,0.16)] bg-white p-3 text-[12px] font-normal focus-visible:ring-[#7A5C4D]"
      />
    </label>
  );
}

function Next({
  label = "Continuar",
  onClick,
  disabled,
}: {
  label?: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      onClick={onClick}
      disabled={disabled}
      className="semana-primary text-[12px] min-h-11 sm:h-auto sm:min-h-9 w-full rounded-[12px] font-bold"
    >
      {label}
      <ChevronRight className="ml-2 h-4 w-4" />
    </Button>
  );
}
