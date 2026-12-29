import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Plus,
  BriefcaseBusiness,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  usePlanos,
  useDesfazerExecucao,
  useExecucoes,
  useRegistrarExecucao,
  useToggleTarefa,
  type PlanoWithMeta,
} from "@/hooks/usePlanos";
import {
  useAgendamentos,
  useAlternarCronometroAgendamento,
  useFinalizarCronometroAgendamento,
  useMaterializarRecorrencias,
  useReagendarTarefa,
} from "@/hooks/useAgendamentos";
import { useAppSettings } from "@/hooks/useAppSettings";
import { useAuth } from "@/hooks/useAuth";
import {
  useCompromissos,
  useConcluirOcorrencia,
  useRemarcarDaquiEmDiante,
} from "@/hooks/useCompromissos";
import {
  useActions,
  useScheduleAction,
  useToggleAction,
  type ActionItem,
} from "@/hooks/useActions";
import { NovoCompromissoModal } from "@/components/calendar/NovoCompromissoModal";
import { HourlyCalendarGrid } from "@/components/calendar/HourlyCalendarGrid";
import {
  EventoCalendarioModal,
  type EventoCalendarioSelecionado,
} from "@/components/calendar/EventoCalendarioModal";
import { NovoPlanoModal } from "@/components/planos/NovoPlanoModal";
import { AgendarAcaoModal } from "@/components/planos/AgendarAcaoModal";
import { AgendarAcaoAvulsaModal } from "@/components/actions/AgendarAcaoAvulsaModal";
import {
  configuracaoRecorrenciaCompleta,
  diasRecorrenciaPersistida,
  execucoesEsperadasNaSemana,
  formatCronometro,
  formatTotalHoras,
  hhmm,
  horarioEmMinutos,
  minutosReaisDoCronometro,
  segundosDoCronometro,
  totalSemana,
} from "@/lib/agenda";
import { getFrequencia, quantidadePorExecucao } from "@/lib/execucao";
import { capacidadePlanejavel } from "@/lib/capacidade";
import type { Tarefa } from "@/lib/metas";
import {
  useAutoSyncGoogleCalendar,
  useGoogleBusyBlocks,
} from "@/hooks/useGoogleCalendar";

type CalendarTask = PlanoWithMeta["tarefas"][number] & {
  plano: string;
  area: string;
  meta: string | null;
};

const startOfWeek = (date: Date) => {
  const d = new Date(date);
  const day = d.getDay();
  d.setDate(d.getDate() - day + (day === 0 ? -6 : 1));
  d.setHours(0, 0, 0, 0);
  return d;
};
const iso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const addDays = (date: Date, amount: number) => {
  const d = new Date(date);
  d.setDate(d.getDate() + amount);
  return d;
};
const dateFromParam = (value: string | null) => {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return hoje;
  const parsed = new Date(`${value}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return hoje;
  parsed.setHours(0, 0, 0, 0);
  return parsed;
};

const BOTAO_NEUTRO =
  "h-11 rounded-[10px] border-[rgba(20,20,24,0.16)] bg-white text-[12px] font-bold text-[#1C1C1E] hover:bg-[#F7ECE5] sm:h-9";

export default function CalendarPage() {
  const [searchParams] = useSearchParams();
  const requestedWeek = searchParams.get("semana");
  const { data: planos, isLoading } = usePlanos();
  const { data: execucoes = [] } = useExecucoes();
  const { user } = useAuth();
  const { data: settings } = useAppSettings();
  const { data: actions = [], isLoading: actionsLoading } = useActions();
  const toggle = useToggleTarefa();
  const registrarExecucao = useRegistrarExecucao();
  const desfazerExecucao = useDesfazerExecucao();
  const toggleAction = useToggleAction();
  const scheduleAction = useScheduleAction();
  const reagendar = useReagendarTarefa();
  const alternarCronometro = useAlternarCronometroAgendamento();
  const finalizarCronometro = useFinalizarCronometroAgendamento();
  const materializar = useMaterializarRecorrencias();
  const [anchor, setAnchor] = useState(() => dateFromParam(requestedWeek));
  const [calendarSpan, setCalendarSpan] = useState<1 | 3>(() =>
    // Tres colunas nao cabem no celular sem rolar para o lado.
    window.innerWidth < 640 ? 1 : 3,
  );
  const [novoOpen, setNovoOpen] = useState(false);
  const [compromissoOpen, setCompromissoOpen] = useState(false);
  const [compromissoData, setCompromissoData] = useState<string>();
  const concluirOcorrencia = useConcluirOcorrencia();
  const remarcarCompromisso = useRemarcarDaquiEmDiante();
  const days = useMemo(
    () => Array.from({ length: calendarSpan }, (_, i) => addDays(anchor, i)),
    [anchor, calendarSpan],
  );
  const weekStart = useMemo(() => startOfWeek(anchor), [anchor]);
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart],
  );
  const weekDates = useMemo(() => weekDays.map(iso), [weekDays]);
  const queryStart = iso(startOfWeek(days[0]));
  const queryEnd = iso(addDays(startOfWeek(days[days.length - 1]), 6));
  const { data: googleBusy = [] } = useGoogleBusyBlocks(queryStart, queryEnd);
  // Sincroniza ao abrir a agenda e a cada troca de semana.
  // Religado em 12/10/2026, depois que o deploy das edge functions passou a
  // acontecer de verdade: o ciclo que multiplicava execucoes vinha do webhook
  // (WEBHOOK_HABILITADO = false em googleCalendarSync.ts), nao deste gatilho,
  // e o teto LIMITE_CRIACOES_POR_SYNC aborta qualquer rodada anormal.
  useAutoSyncGoogleCalendar(`${queryStart}:${queryEnd}`, true);
  const queryDates = useMemo(() => {
    const datas: string[] = [];
    let atual = new Date(`${queryStart}T12:00:00`);
    const fim = new Date(`${queryEnd}T12:00:00`);
    while (atual <= fim) {
      datas.push(iso(atual));
      atual = addDays(atual, 1);
    }
    return datas;
  }, [queryStart, queryEnd]);
  const { data: agendamentos = [] } = useAgendamentos(queryStart, queryEnd);
  const { data: compromissos = [] } = useCompromissos(
    queryStart,
    queryEnd,
  );

  const [agendar, setAgendar] = useState<{
    tarefa: Tarefa;
    data?: string;
    agendamentoId?: string;
    hora?: string;
    duracao?: number | null;
  } | null>(null);
  const [agendarAvulsa, setAgendarAvulsa] = useState<ActionItem | null>(null);
  const [concluindoId, setConcluindoId] = useState<string | null>(null);
  const [timerPendingId, setTimerPendingId] = useState<string | null>(null);
  const [eventoSelecionado, setEventoSelecionado] =
    useState<EventoCalendarioSelecionado | null>(null);

  const tasks = useMemo<CalendarTask[]>(
    () =>
      (planos ?? []).flatMap((plano) =>
        plano.tarefas
          .filter((task) => task.responsavel_id === user?.id)
          .map((task) => ({
            ...task,
            plano: plano.titulo,
            area: plano.meta?.area ?? "Sem área",
            meta: plano.meta?.nome ?? null,
          })),
      ),
    [planos, user?.id],
  );
  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const execucaoPorAgendamento = useMemo(
    () =>
      new Map(
        execucoes
          .filter((execucao) => execucao.agendamento_id)
          .map((execucao) => [execucao.agendamento_id as string, execucao]),
      ),
    [execucoes],
  );
  const inicioSemana = iso(weekDays[0]);
  const fimSemana = iso(weekDays[6]);
  const agendamentosDaSemana = useMemo(
    () =>
      agendamentos.filter(
        (item) => item.data >= inicioSemana && item.data <= fimSemana,
      ),
    [agendamentos, inicioSemana, fimSemana],
  );
  const compromissosDaSemana = useMemo(
    () =>
      compromissos.filter(
        (item) => item.data >= inicioSemana && item.data <= fimSemana,
      ),
    [compromissos, inicioSemana, fimSemana],
  );
  const agendamentosPorTarefa = useMemo(
    () =>
      agendamentosDaSemana.reduce((map, agendamento) => {
        map.set(
          agendamento.tarefa_id,
          (map.get(agendamento.tarefa_id) ?? 0) + 1,
        );
        return map;
      }, new Map<string, number>()),
    [agendamentosDaSemana],
  );
  const temRotinaAutomaticaAtiva = (task: CalendarTask) =>
    configuracaoRecorrenciaCompleta(
      task.frequencia,
      task.duracao_minutos,
      task.horario_preferencial,
      diasRecorrenciaPersistida(task.frequencia, task.dias_semana),
    ) &&
    ["diaria", "semanal", "mensal"].includes(task.frequencia) &&
    (!task.data_inicio || task.data_inicio <= fimSemana) &&
    (!task.data_fim || task.data_fim >= inicioSemana);
  const progressoAgenda = (task: Tarefa, dataReferencia?: string) => {
    const inicio = dataReferencia
      ? startOfWeek(new Date(`${dataReferencia}T12:00:00`))
      : weekStart;
    const datas = Array.from({ length: 7 }, (_, index) =>
      iso(addDays(inicio, index)),
    );
    const [primeiroDia, ultimoDia] = [datas[0], datas[6]];
    const semanaAtual = primeiroDia === inicioSemana;
    const agendadas = semanaAtual
      ? (agendamentosPorTarefa.get(task.id) ?? 0)
      : agendamentos.filter(
          (item) =>
            item.tarefa_id === task.id &&
            item.data >= primeiroDia &&
            item.data <= ultimoDia,
        ).length;
    const necessarias = execucoesEsperadasNaSemana(task, datas);
    return {
      agendadas,
      necessarias,
      faltam: Math.max(0, necessarias - agendadas),
    };
  };
  const availableToSchedule = tasks.filter((task) => {
    const progresso = progressoAgenda(task);
    return (
      !task.concluida &&
      progresso.faltam > 0 &&
      (!temRotinaAutomaticaAtiva(task) || progresso.agendadas > 0)
    );
  });
  const scheduledStandalone = actions.filter((action) =>
    Boolean(
      action.data_agendada &&
      action.hora_inicio &&
      action.duracao_minutos &&
      action.data_agendada >= inicioSemana &&
      action.data_agendada <= fimSemana,
    ),
  );
  const standaloneToSchedule = actions.filter(
    (action) =>
      !action.concluida &&
      (!action.data_agendada || !action.hora_inicio || !action.duracao_minutos),
  );
  const overdue = tasks.filter(
    (task) => !task.concluida && task.prazo && task.prazo < iso(new Date()),
  );
  const dataLonga = (d: Date) =>
    d.toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
  const primeiroDia = days[0];
  const ultimoDia = days[days.length - 1];
  const periodLabel =
    days.length === 1
      ? primeiroDia.toLocaleDateString("pt-BR", {
          weekday: "long",
          day: "numeric",
          month: "long",
        })
      : `${primeiroDia.getMonth() === ultimoDia.getMonth() ? primeiroDia.getDate() : dataLonga(primeiroDia)} a ${dataLonga(ultimoDia)}`;
  const minutosCompromissos = compromissosDaSemana.reduce((total, c) => {
    const [hi, mi] = c.hora_inicio.split(":").map(Number);
    const [hf, mf] = c.hora_fim.split(":").map(Number);
    return total + (hf * 60 + mf - hi * 60 - mi);
  }, 0);
  const minutosAvulsos = scheduledStandalone.reduce(
    (total, action) => total + (action.duracao_minutos ?? 0),
    0,
  );
  const minutosGoogle = googleBusy
    .filter((item) => item.data >= inicioSemana && item.data <= fimSemana)
    .reduce(
      (total, item) =>
        total +
        Math.max(
          0,
          horarioEmMinutos(item.hora_fim) - horarioEmMinutos(item.hora_inicio),
        ),
      0,
    );
  const minutosSemana =
    totalSemana(weekDates, agendamentosDaSemana) +
    minutosAvulsos +
    minutosCompromissos +
    minutosGoogle;
  // Mesma regra dos 70% da tela Semana, para as duas nunca discordarem.
  const limiteSemana =
    capacidadePlanejavel(settings?.capacidade_diaria_minutos) * 7;
  const excessoSemana = minutosSemana - limiteSemana;
  const recurrenceSignature = tasks
    .map(
      (task) =>
        `${task.id}:${task.frequencia}:${task.execucoes_planejadas}:${task.data_inicio}:${task.data_fim}:${task.horario_preferencial}:${task.duracao_minutos}:${(task.dias_semana ?? []).join(",")}`,
    )
    .join("|");

  useEffect(() => {
    if (requestedWeek) setAnchor(dateFromParam(requestedWeek));
  }, [requestedWeek]);

  useEffect(() => {
    if (!tasks.length) return;
    materializar.mutate({ tarefas: tasks, datas: queryDates });
    // A semana e a configuração das tarefas determinam as ocorrências; o hook evita duplicatas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryStart, queryEnd, recurrenceSignature]);

  const abrirAcaoDoPlano = (agendamentoId: string) => {
    const agendamento = agendamentos.find((item) => item.id === agendamentoId);
    const tarefa = agendamento ? taskById.get(agendamento.tarefa_id) : null;
    if (agendamento && tarefa) {
      setEventoSelecionado({ tipo: "plano", agendamento, tarefa });
    }
  };
  const abrirAcaoAvulsa = (actionId: string) => {
    const action = actions.find((item) => item.id === actionId);
    if (action) setEventoSelecionado({ tipo: "avulsa", action });
  };
  const abrirCompromisso = (compromissoId: string) => {
    const compromisso = compromissos.find((item) => item.id === compromissoId);
    if (compromisso) setEventoSelecionado({ tipo: "compromisso", compromisso });
  };
  const dataSugeridaParaTarefa = (taskId: string) => {
    const blocos = agendamentosDaSemana.filter(
      (item) => item.tarefa_id === taskId,
    );
    if (blocos.length === 0) return inicioSemana;
    const ultimaData = blocos[blocos.length - 1].data;
    const proxima = iso(addDays(new Date(`${ultimaData}T12:00:00`), 1));
    return proxima <= fimSemana ? proxima : ultimaData;
  };

  const desmarcarAgendamento = async (agendamentoId: string) => {
    const agendamento = agendamentos.find((item) => item.id === agendamentoId);
    if (!agendamento) return;
    const tarefa = taskById.get(agendamento.tarefa_id);
    setConcluindoId(agendamentoId);
    try {
      await desfazerExecucao.mutateAsync({
        tarefaId: agendamento.tarefa_id,
        agendamentoId,
      });
      if (tarefa && getFrequencia(tarefa) === "unica" && tarefa.concluida) {
        await toggle.mutateAsync({ id: tarefa.id, concluida: false });
      }
      toast.success("Tarefa desmarcada.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Não foi possível desmarcar.",
      );
    } finally {
      setConcluindoId(null);
    }
  };

  const marcarAgendamentoComoFeito = async (agendamentoId: string) => {
    if (execucaoPorAgendamento.has(agendamentoId)) return;
    const agendamento = agendamentos.find(
      (item) => item.id === agendamentoId,
    );
    const tarefa = agendamento
      ? taskById.get(agendamento.tarefa_id)
      : undefined;
    if (!agendamento || !tarefa) return;

    setConcluindoId(agendamentoId);
    try {
      const segundosCronometrados = segundosDoCronometro(agendamento);
      const tempoRealMinutos = minutosReaisDoCronometro(segundosCronometrados);
      if (
        agendamento.cronometro_iniciado_em ||
        segundosCronometrados > 0
      ) {
        await finalizarCronometro.mutateAsync({
          id: agendamento.id,
          segundos: segundosCronometrados,
        });
      }
      await registrarExecucao.mutateAsync({
        tarefaId: tarefa.id,
        agendamentoId,
        quantidade: quantidadePorExecucao(tarefa),
        data: agendamento.data,
        tempoRealMinutos,
      });
      if (getFrequencia(tarefa) === "unica" && !tarefa.concluida) {
        await toggle.mutateAsync({ id: tarefa.id, concluida: true });
      }
      toast.success(
        tempoRealMinutos
          ? `Tarefa finalizada em ${formatCronometro(segundosCronometrados)}. Execução registrada.`
          : "Execução registrada. O resultado da meta continua separado.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível marcar esta execução como feita.",
      );
    } finally {
      setConcluindoId(null);
    }
  };

  const alternarTimer = async (agendamento: (typeof agendamentos)[number]) => {
    setTimerPendingId(agendamento.id);
    try {
      const resultado = await alternarCronometro.mutateAsync(agendamento);
      toast.success(
        resultado.ativo
          ? "Cronômetro iniciado. Pode executar a tarefa."
          : `Cronômetro pausado em ${formatCronometro(resultado.segundos)}.`,
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível atualizar o cronômetro.",
      );
    } finally {
      setTimerPendingId(null);
    }
  };

  return (
    <AppShell>
      <div className="performance-page calendario-premium space-y-4">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="calendario-mono text-[11px] uppercase tracking-[0.14em] text-[#4A4A50]">Calendário</div>
            <h1 className="calendario-title mt-1 text-[22px] leading-tight sm:text-[24px]">
              Meu calendário estratégico
            </h1>
            <p className="mt-0.5 text-[12px] text-[#55555C] first-letter:uppercase">
              {periodLabel}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <Button
                size="icon"
                variant="outline"
                aria-label="Período anterior"
                className={`${BOTAO_NEUTRO} w-11 sm:w-9`}
                onClick={() => setAnchor(addDays(anchor, -calendarSpan))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                className={`${BOTAO_NEUTRO} px-3`}
                onClick={() => setAnchor(dateFromParam(null))}
              >
                Hoje
              </Button>
              <Button
                size="icon"
                variant="outline"
                aria-label="Próximo período"
                className={`${BOTAO_NEUTRO} w-11 sm:w-9`}
                onClick={() => setAnchor(addDays(anchor, calendarSpan))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <div className="calendario-segmented" role="group" aria-label="Período do calendário">
              {([1, 3] as const).map((dias) => (
                <button
                  key={dias}
                  type="button"
                  data-active={calendarSpan === dias}
                  aria-pressed={calendarSpan === dias}
                  className="px-4 text-[12px] font-bold"
                  onClick={() => setCalendarSpan(dias)}
                >
                  {dias === 1 ? "Dia" : "3 dias"}
                </button>
              ))}
            </div>
            <Button
              variant="outline"
              className={`${BOTAO_NEUTRO} px-3`}
              onClick={() => {
                setCompromissoData(iso(days[0]));
                setCompromissoOpen(true);
              }}
            >
              <BriefcaseBusiness className="mr-1.5 h-4 w-4" />
              Novo compromisso
            </Button>
            <Button
              onClick={() => setNovoOpen(true)}
              className="calendario-primary h-11 rounded-[10px] px-3 text-[12px] font-bold sm:h-9"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Novo plano
            </Button>
          </div>
        </header>

        <div
          className={`rounded-[12px] px-4 py-2.5 text-[12px] leading-relaxed ${excessoSemana > 0 ? "bg-[#FBEAEA] text-[#7D1D22]" : "bg-[#DFE8DF] text-[#22422F]"}`}
        >
          <strong>
            {excessoSemana > 0
              ? `Semana com ${formatTotalHoras(excessoSemana)} a mais:`
              : "A semana cabe:"}
          </strong>{" "}
          {formatTotalHoras(minutosSemana)} planejadas para{" "}
          {formatTotalHoras(limiteSemana)} que cabem.
        </div>

        {isLoading || actionsLoading ? (
          <Skeleton className="h-[440px] w-full rounded-[20px]" />
        ) : (
        <HourlyCalendarGrid
          days={days}
          agendamentos={agendamentos}
          acoesAvulsas={actions}
          compromissos={compromissos}
          googleBusy={googleBusy}
          taskById={taskById}
          completedActionIds={new Set(execucaoPorAgendamento.keys())}
          completingActionId={concluindoId}
          timerPendingId={timerPendingId}
          onOpenDay={(data) => {
            setCompromissoData(data);
            setCompromissoOpen(true);
          }}
          onOpenAction={abrirAcaoDoPlano}
          onOpenStandaloneAction={abrirAcaoAvulsa}
          onOpenCommitment={abrirCompromisso}
          onMarkActionDone={marcarAgendamentoComoFeito}
          onUndoAction={desmarcarAgendamento}
          onToggleTimer={alternarTimer}
          onToggleStandaloneAction={(id, concluida) =>
            toggleAction.mutate({ id, concluida })
          }
          onToggleCommitment={(compromisso, concluido) =>
            concluirOcorrencia.mutate({ compromisso, concluido })
          }
          onMoveAction={(id, data, hora) => {
            const atual = agendamentos.find((item) => item.id === id);
            if (atual)
              reagendar.mutate({
                id,
                data,
                horaInicio: hora,
                duracaoMinutos: atual.duracao_minutos,
              });
          }}
          onMoveStandaloneAction={(id, data, hora) => {
            const action = actions.find((item) => item.id === id);
            if (action?.duracao_minutos)
              scheduleAction.mutate({
                id,
                data,
                horaInicio: hora,
                duracaoMinutos: action.duracao_minutos,
              });
          }}
          onMoveCommitment={(id, data, hora) => {
            const atual = compromissos.find((item) => item.id === id);
            if (!atual) return;
            const [hi, mi] = atual.hora_inicio.split(":").map(Number);
            const [hf, mf] = atual.hora_fim.split(":").map(Number);
            const duracao = hf * 60 + mf - hi * 60 - mi;
            const [nh, nm] = hora.split(":").map(Number);
            const fim = nh * 60 + nm + duracao;
            // Arrastar tambem e edicao: so daqui para frente.
            remarcarCompromisso.mutate({
              compromisso: atual,
              data,
              hora_inicio: hora,
              hora_fim: `${String(Math.floor(fim / 60)).padStart(2, "0")}:${String(fim % 60).padStart(2, "0")}`,
              hoje: iso(new Date()),
            });
          }}
        />
        )}

        {(availableToSchedule.length > 0 ||
          standaloneToSchedule.length > 0) && (
          <section className="calendario-card p-4">
            <h2 className="calendario-title text-[17px] leading-tight">
              Pendências para agendar nesta semana
            </h2>
            <p className="text-[11px] text-muted-foreground">
              Aqui aparecem ações de planos e prioridades avulsas que ainda não
              têm um bloco protegido.
            </p>
            <div className="mt-3 grid gap-2 md:grid-cols-2">
              {availableToSchedule.slice(0, 8).map((t) => {
                const progresso = progressoAgenda(t);
                return (
                  <div
                    key={t.id}
                    className="calendario-card-soft flex items-center justify-between gap-2 p-3"
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-semibold leading-snug">
                        {t.descricao}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {t.plano} ·{" "}
                        {t.duracao_minutos
                          ? `${t.duracao_minutos} min por execução`
                          : "sem duração estimada"}
                      </div>
                      <div className="mt-1 text-[11px] font-semibold text-[#76574A]">
                        {progresso.agendadas} de {progresso.necessarias}{" "}
                        agendadas · faltam {progresso.faltam}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="shrink-0 text-[11px]"
                      onClick={() =>
                        setAgendar({
                          tarefa: t,
                          data: dataSugeridaParaTarefa(t.id),
                        })
                      }
                    >
                      <CalendarClock className="mr-1 h-3.5 w-3.5" />
                      Agendar próxima
                    </Button>
                  </div>
                );
              })}
              {standaloneToSchedule.slice(0, 8).map((action) => (
                <div
                  key={action.id}
                  className="calendario-card-soft flex items-center justify-between gap-2 p-3"
                >
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold leading-snug">
                      {action.descricao}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Ação avulsa · {action.area}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0 text-[11px]"
                    onClick={() => setAgendarAvulsa(action)}
                  >
                    <CalendarClock className="mr-1 h-3.5 w-3.5" />
                    Agendar
                  </Button>
                </div>
              ))}
            </div>
          </section>
        )}

        {overdue.length > 0 && (
          <section>
            <TaskList
              title="Ações atrasadas"
              icon={<CircleAlert className="h-4 w-4 text-[#76574A]" />}
              tasks={overdue}
              onToggle={(id, value) => toggle.mutate({ id, concluida: value })}
              onAgendar={(task) => setAgendar({ tarefa: task, data: iso(new Date()) })}
            />
          </section>
        )}

        <NovoPlanoModal open={novoOpen} onOpenChange={setNovoOpen} />
        <NovoCompromissoModal
          open={compromissoOpen}
          onOpenChange={setCompromissoOpen}
          dataInicial={compromissoData}
        />
        <AgendarAcaoModal
          open={!!agendar}
          onOpenChange={(v) => !v && setAgendar(null)}
          tarefa={agendar?.tarefa ?? null}
          dataInicial={agendar?.data}
          agendamentoId={agendar?.agendamentoId}
          horaInicial={agendar?.hora}
          duracaoInicial={agendar?.duracao}
          agendadasNaSemana={
            agendar
              ? progressoAgenda(agendar.tarefa, agendar.data).agendadas
              : 0
          }
          execucoesNecessarias={
            agendar
              ? progressoAgenda(agendar.tarefa, agendar.data).necessarias
              : 1
          }
        />
        <AgendarAcaoAvulsaModal
          open={!!agendarAvulsa}
          onOpenChange={(value) => !value && setAgendarAvulsa(null)}
          action={agendarAvulsa}
        />
        <EventoCalendarioModal
          open={!!eventoSelecionado}
          onOpenChange={(value) => !value && setEventoSelecionado(null)}
          evento={eventoSelecionado}
          onReagendarPlano={(agendamento, tarefa) =>
            setAgendar({
              tarefa,
              data: agendamento.data,
              agendamentoId: agendamento.id,
              hora: hhmm(agendamento.hora_inicio),
              duracao: agendamento.duracao_minutos,
            })
          }
          onReagendarAvulsa={setAgendarAvulsa}
        />
      </div>
    </AppShell>
  );
}

function TaskList({
  title,
  icon,
  tasks,
  onToggle,
  onAgendar,
}: {
  title: string;
  icon: React.ReactNode;
  tasks: CalendarTask[];
  onToggle: (id: string, value: boolean) => void;
  /** Quando informado, cada ação ganha o botão de remarcar. */
  onAgendar?: (task: CalendarTask) => void;
}) {
  const mostradas = tasks.slice(0, 6);
  const restantes = tasks.length - mostradas.length;
  return (
    <div className="calendario-card p-4">
      <div className="mb-3 flex items-center gap-2">
        <span>{icon}</span>
        <h2 className="calendario-title text-[17px] leading-tight">{title}</h2>
      </div>
      <div className="divide-y">
        {mostradas.map((task) => (
          // Linha não é mais um label inteiro: tocar no texto marcava a ação
          // como concluída sem querer. Só a caixa conclui.
          <div key={task.id} className="flex items-start gap-3 py-3">
            <Checkbox
              checked={task.concluida}
              aria-label={`Marcar "${task.descricao}" como concluída`}
              onCheckedChange={(v) => onToggle(task.id, v === true)}
              className="mt-0.5 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-semibold">{task.descricao}</div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                {task.plano}
                {task.prazo
                  ? ` · ${new Date(`${task.prazo}T12:00:00`).toLocaleDateString("pt-BR")}`
                  : ""}
              </div>
            </div>
            {onAgendar && !task.concluida && (
              <Button
                size="sm"
                variant="outline"
                className="shrink-0"
                onClick={() => onAgendar(task)}
              >
                <CalendarClock className="mr-1 h-3.5 w-3.5" />
                Remarcar
              </Button>
            )}
          </div>
        ))}
      </div>
      {restantes > 0 && (
        <p className="mt-3 border-t pt-3 text-[11px] text-muted-foreground">
          Mais {restantes} além destas.
        </p>
      )}
    </div>
  );
}
