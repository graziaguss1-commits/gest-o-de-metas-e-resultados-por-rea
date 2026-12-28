import { useMemo, useState, type CSSProperties } from "react";
import { Check, Loader2, MoreHorizontal } from "lucide-react";
import type { Agendamento } from "@/lib/agenda";
import type { Compromisso } from "@/hooks/useCompromissos";
import type { ActionItem } from "@/hooks/useActions";
import type { Tarefa } from "@/lib/metas";
import { formatDuracao, hhmm, horaFim } from "@/lib/agenda";
import { TaskTimerButton } from "@/components/calendar/TaskTimerButton";
import type { GoogleBusyBlock } from "@/hooks/useGoogleCalendar";
import { agruparFila, rotuloJanela } from "@/lib/filaBloco";
import {
  PainelBloco,
  type BlocoSelecionado,
  type ItemPainelBloco,
} from "@/components/calendar/PainelBloco";

const START = 6;
const END = 22;
const SLOT = 30;
const SLOT_HEIGHT = 44;
const MIN_EVENT_HEIGHT = 34;
const EVENT_GAP = 4;
const slots = Array.from(
  { length: (END - START) * 2 },
  (_, i) => START * 60 + i * SLOT,
);
const time = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const minutesOf = (value: string) => {
  const [h, m] = hhmm(value).split(":").map(Number);
  return h * 60 + m;
};

type LayoutSeed = {
  key: string;
  top: number;
  height: number;
};

type EventLayout = LayoutSeed & {
  lane: number;
  laneCount: number;
};

/**
 * Blocos muito curtos precisam de uma altura mínima para continuarem
 * clicáveis. Quando essa altura visual invade o próximo horário, distribuímos
 * os itens em colunas para que nenhum título fique escondido atrás de outro.
 */
function calcularLayouts(seeds: LayoutSeed[]) {
  const layouts = new Map<string, EventLayout>();
  const ordenados = [...seeds].sort(
    (a, b) => a.top - b.top || b.height - a.height || a.key.localeCompare(b.key),
  );
  let cluster: LayoutSeed[] = [];
  let fimDoCluster = Number.NEGATIVE_INFINITY;

  const distribuirCluster = () => {
    if (!cluster.length) return;
    const fimPorColuna: number[] = [];
    const atribuicoes = cluster.map((item) => {
      let lane = fimPorColuna.findIndex((fim) => fim <= item.top + 0.5);
      if (lane < 0) lane = fimPorColuna.length;
      fimPorColuna[lane] = item.top + item.height;
      return { item, lane };
    });
    const laneCount = Math.max(1, fimPorColuna.length);
    atribuicoes.forEach(({ item, lane }) =>
      layouts.set(item.key, { ...item, lane, laneCount }),
    );
  };

  ordenados.forEach((item) => {
    if (cluster.length && item.top >= fimDoCluster - 0.5) {
      distribuirCluster();
      cluster = [];
      fimDoCluster = Number.NEGATIVE_INFINITY;
    }
    cluster.push(item);
    fimDoCluster = Math.max(fimDoCluster, item.top + item.height);
  });
  distribuirCluster();
  return layouts;
}

const estiloDoLayout = (layout: EventLayout): CSSProperties => {
  const largura = 100 / layout.laneCount;
  return {
    top: layout.top,
    height: layout.height,
    left: `calc(${layout.lane * largura}% + ${EVENT_GAP}px)`,
    width: `calc(${largura}% - ${EVENT_GAP * 2}px)`,
  };
};

type DragData = {
  kind: "acao" | "acao-avulsa" | "compromisso";
  id: string;
};

type Props = {
  days: Date[];
  agendamentos: Agendamento[];
  acoesAvulsas: ActionItem[];
  compromissos: Compromisso[];
  googleBusy?: GoogleBusyBlock[];
  taskById: Map<
    string,
    Tarefa & { area?: string; meta?: string | null; plano?: string }
  >;
  completedActionIds: Set<string>;
  realMinutesByActionId: Map<string, number | null>;
  completingActionId: string | null;
  timerPendingId: string | null;
  onMoveAction: (id: string, data: string, hora: string) => void;
  onMoveStandaloneAction: (id: string, data: string, hora: string) => void;
  onMoveCommitment: (id: string, data: string, hora: string) => void;
  onOpenAction: (id: string) => void;
  onOpenStandaloneAction: (id: string) => void;
  onOpenCommitment: (id: string) => void;
  onOpenDay: (data: string) => void;
  onMarkActionDone: (id: string) => void;
  onToggleTimer: (agendamento: Agendamento) => void;
  onToggleStandaloneAction: (id: string, concluida: boolean) => void;
  /** Recebe o compromisso inteiro: a conclusao e gravada por OCORRENCIA,
   *  e a chave dela (serie + data original) nao cabe num id so. */
  onToggleCommitment: (compromisso: Compromisso, concluido: boolean) => void;
};

export function HourlyCalendarGrid({
  days,
  agendamentos,
  acoesAvulsas,
  compromissos,
  googleBusy = [],
  taskById,
  completedActionIds,
  realMinutesByActionId,
  completingActionId,
  timerPendingId,
  onMoveAction,
  onMoveStandaloneAction,
  onMoveCommitment,
  onOpenAction,
  onOpenStandaloneAction,
  onOpenCommitment,
  onOpenDay,
  onMarkActionDone,
  onToggleTimer,
  onToggleStandaloneAction,
  onToggleCommitment,
}: Props) {
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const drag = (event: React.DragEvent, data: DragData) =>
    event.dataTransfer.setData("application/json", JSON.stringify(data));
  const drop = (event: React.DragEvent, data: string, hora: string) => {
    event.preventDefault();
    try {
      const dragged = JSON.parse(
        event.dataTransfer.getData("application/json"),
      ) as DragData;
      if (dragged.kind === "acao") onMoveAction(dragged.id, data, hora);
      else if (dragged.kind === "acao-avulsa") {
        onMoveStandaloneAction(dragged.id, data, hora);
      } else {
        onMoveCommitment(dragged.id, data, hora);
      }
    } catch {
      // Arrastes externos são ignorados.
    }
  };
  const openWithKeyboard = (event: React.KeyboardEvent, onOpen: () => void) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onOpen();
  };

  const [selecionado, setSelecionado] = useState<string | null>(null);
  const alternarSelecionado = (chave: string) =>
    setSelecionado((atual) => (atual === chave ? null : chave));

  /** Blocos clicáveis da grade, para o painel lateral de detalhe. */
  const blocosPainel = useMemo<BlocoSelecionado[]>(() => {
    const blocos: BlocoSelecionado[] = [];
    days.forEach((day) => {
      const data = iso(day);
      const itens = [
        ...agendamentos
          .filter((item) => item.data === data)
          .flatMap((item) => {
            const task = taskById.get(item.tarefa_id);
            if (!task) return [];
            const inicio = hhmm(item.hora_inicio);
            return [
              {
                kind: "plano" as const,
                id: item.id,
                inicio,
                fim: horaFim(inicio, item.duracao_minutos),
                tipo: "plano" as const,
                ordem: task.ordem,
                impacto: task.impacto,
                esforco: task.esforco,
                titulo: task.descricao,
                plano: task.plano,
                duracao: item.duracao_minutos,
                concluido: completedActionIds.has(item.id),
              },
            ];
          }),
        ...acoesAvulsas
          .filter(
            (item) =>
              item.data_agendada === data &&
              item.hora_inicio &&
              item.duracao_minutos,
          )
          .map((item) => {
            const inicio = hhmm(item.hora_inicio as string);
            return {
              kind: "avulsa" as const,
              id: item.id,
              inicio,
              fim: horaFim(inicio, item.duracao_minutos as number),
              tipo: "avulsa" as const,
              ordem: null,
              impacto: item.impacto,
              esforco: item.esforco,
              titulo: item.descricao,
              plano: "Ação avulsa",
              duracao: item.duracao_minutos as number,
              concluido: item.concluida,
            };
          }),
      ];
      agruparFila(itens).forEach((grupo) => {
        const soma = grupo.itens.reduce((total, item) => total + item.duracao, 0);
        const planos = [
          ...new Set(grupo.itens.map((item) => item.plano).filter(Boolean)),
        ];
        blocos.push({
          chave: grupo.agrupado
            ? `fila:${data}@${grupo.inicio}`
            : `${grupo.itens[0].kind}:${grupo.itens[0].id}`,
          data,
          inicio: grupo.inicio,
          fim: grupo.fimJanela,
          titulo:
            grupo.itens.length === 1
              ? grupo.itens[0].titulo
              : planos.length === 1
                ? (planos[0] as string)
                : rotuloJanela(grupo.inicio, grupo.fimJanela),
          aviso:
            grupo.itens.length > 1 && soma > 60
              ? `São ${grupo.itens.length} tarefas somando ${formatDuracao(soma)} neste bloco.`
              : null,
          itens: grupo.itens.map((item) => ({
            id: `${item.kind}:${item.id}`,
            titulo: item.titulo,
            concluido: item.concluido,
            podeConcluir: item.kind === "avulsa" || !item.concluido,
            pendente:
              completingActionId === item.id || timerPendingId === item.id,
          })),
        });
      });
      compromissos
        .filter((item) => item.data === data)
        .forEach((item) =>
          blocos.push({
            chave: `compromisso:${item.id}`,
            data,
            inicio: hhmm(item.hora_inicio),
            fim: hhmm(item.hora_fim),
            titulo: item.titulo,
            aviso: null,
            itens: [
              {
                id: `compromisso:${item.id}`,
                titulo: item.titulo,
                concluido: item.concluido,
                podeConcluir: item.recorrencia === "nenhuma",
              },
            ],
          }),
        );
      googleBusy
        .filter((item) => item.data === data)
        .forEach((item) =>
          blocos.push({
            chave: `google:${item.id}`,
            data,
            inicio: hhmm(item.hora_inicio),
            fim: hhmm(item.hora_fim),
            titulo: "Ocupado no Google",
            aviso: null,
            itens: [
              {
                id: `google:${item.id}`,
                titulo: "Horário reservado no Google Agenda",
                concluido: false,
                podeConcluir: false,
              },
            ],
          }),
        );
    });
    return blocos;
  }, [
    days,
    agendamentos,
    acoesAvulsas,
    compromissos,
    googleBusy,
    taskById,
    completedActionIds,
    completingActionId,
    timerPendingId,
  ]);
  const blocoSelecionado =
    blocosPainel.find((bloco) => bloco.chave === selecionado) ?? null;

  const concluirItemPainel = (item: ItemPainelBloco) => {
    const [kind, id] = item.id.split(/:(.+)/);
    if (kind === "plano") onMarkActionDone(id);
    else if (kind === "avulsa") onToggleStandaloneAction(id, !item.concluido);
    else if (kind === "compromisso") {
      const compromisso = compromissos.find((c) => c.id === id);
      if (compromisso) onToggleCommitment(compromisso, !item.concluido);
    }
  };
  const abrirItemPainel = (item: ItemPainelBloco) => {
    const [kind, id] = item.id.split(/:(.+)/);
    if (kind === "plano") onOpenAction(id);
    else if (kind === "avulsa") onOpenStandaloneAction(id);
    else if (kind === "compromisso") onOpenCommitment(id);
  };

  return (
    <>
    <div className="calendario-grid overflow-x-auto">
      {/* Um dia só não precisa de largura mínima: herdar os 760px de três
          dias criaria rolagem horizontal numa coluna que cabe na tela. */}
      <div
        className={`grid ${
          days.length === 1
            ? ""
            : days.length <= 3
              ? "min-w-[760px]"
              : "min-w-[1050px]"
        }`}
        style={{
          gridTemplateColumns: `56px repeat(${days.length}, minmax(${
            days.length === 1 ? "0" : days.length <= 3 ? "220px" : "135px"
          }, 1fr))`,
        }}
      >
        <div className="sticky left-0 z-20 h-16 border-b border-[rgba(20,20,24,0.09)] bg-white" />
        {days.map((day) => (
          <button
            key={iso(day)}
            onClick={() => onOpenDay(iso(day))}
            className="flex h-16 flex-col items-center justify-center border-b border-l border-[rgba(20,20,24,0.09)] bg-white p-2 text-center hover:bg-[#F7ECE5]"
          >
            <div className="calendario-mono text-[10px] uppercase tracking-[0.14em] text-[#66666D]">
              {day.toLocaleDateString("pt-BR", { weekday: "short" })}
            </div>
            <div className="calendario-day text-[20px] leading-tight">
              {day.getDate()}
            </div>
          </button>
        ))}

        <div className="sticky left-0 z-20 bg-white">
          {slots.map((minutes) => (
            <div
              key={minutes}
              className="calendario-mono pr-2 text-right text-[11px] text-[#55555C]"
              style={{ height: SLOT_HEIGHT }}
            >
              {minutes % 60 === 0 ? time(minutes) : ""}
            </div>
          ))}
        </div>

        {days.map((day) => {
          const data = iso(day);
          const tasks = agendamentos.filter((item) => item.data === data);
          const standalone = acoesAvulsas.filter(
            (item) =>
              item.data_agendada === data &&
              item.hora_inicio &&
              item.duracao_minutos,
          );
          const fixed = compromissos.filter((item) => item.data === data);
          const google = googleBusy.filter((item) => item.data === data);
          // Ancora mais fila: tarefas na mesma ancora viram um bloco com
          // janela e ordem numerada, em vez de chips soltos no mesmo horario.
          type ItemGrade =
            | { kind: "plano"; id: string; inicio: string; fim: string; tipo: "plano"; ordem?: number | null; impacto?: number | null; esforco?: number | null; titulo: string }
            | { kind: "avulsa"; id: string; inicio: string; fim: string; tipo: "avulsa"; impacto?: number | null; esforco?: number | null; titulo: string };
          const itensGrade: ItemGrade[] = [
            ...tasks.flatMap((item) => {
              const task = taskById.get(item.tarefa_id);
              if (!task) return [];
              const inicio = hhmm(item.hora_inicio);
              return [{ kind: "plano" as const, id: item.id, inicio, fim: horaFim(inicio, item.duracao_minutos), tipo: "plano" as const, ordem: task.ordem, impacto: task.impacto, esforco: task.esforco, titulo: task.descricao }];
            }),
            ...standalone.map((item) => {
              const inicio = hhmm(item.hora_inicio as string);
              return { kind: "avulsa" as const, id: item.id, inicio, fim: horaFim(inicio, item.duracao_minutos as number), tipo: "avulsa" as const, impacto: item.impacto, esforco: item.esforco, titulo: item.descricao };
            }),
          ];
          const gruposGrade = agruparFila(itensGrade);
          const filasGrade = gruposGrade.filter((g) => g.agrupado);
          const idsAgrupados = new Set(filasGrade.flatMap((g) => g.itens.map((i) => `${i.kind}:${i.id}`)));
          const alturaFila = (quantidade: number) => 24 + quantidade * 30;
          const criarSeed = (
            key: string,
            inicio: string,
            duracaoMinutos: number,
          ): LayoutSeed => ({
            key,
            top:
              ((minutesOf(inicio) - START * 60) / SLOT) * SLOT_HEIGHT,
            height: Math.max(
              MIN_EVENT_HEIGHT,
              (Math.max(1, duracaoMinutos) / SLOT) * SLOT_HEIGHT,
            ),
          });
          const layouts = calcularLayouts([
            ...gruposGrade.map((grupo) => {
              const seed = criarSeed(
                grupo.agrupado ? `fila:${grupo.inicio}` : `${grupo.itens[0].kind}:${grupo.itens[0].id}`,
                grupo.inicio,
                minutesOf(grupo.fimJanela) - minutesOf(grupo.inicio),
              );
              return grupo.agrupado ? { ...seed, height: Math.max(seed.height, alturaFila(grupo.itens.length)) } : seed;
            }),
            ...fixed.map((item) =>
              criarSeed(
                `compromisso:${item.id}`,
                item.hora_inicio,
                minutesOf(item.hora_fim) - minutesOf(item.hora_inicio),
              ),
            ),
            ...google.map((item) =>
              criarSeed(
                `google:${item.id}`,
                item.hora_inicio,
                minutesOf(item.hora_fim) - minutesOf(item.hora_inicio),
              ),
            ),
          ]);

          return (
            <div
              key={data}
              className="relative border-l border-[rgba(20,20,24,0.09)]"
              style={{ height: slots.length * SLOT_HEIGHT }}
            >
              {slots.map((minutes) => (
                <div
                  key={minutes}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => drop(event, data, time(minutes))}
                  className="border-t border-[rgba(20,20,24,0.06)] hover:bg-[#F7ECE5]/60"
                  style={{ height: SLOT_HEIGHT }}
                />
              ))}


              {filasGrade.map((grupo) => {
                const layout = layouts.get(`fila:${grupo.inicio}`)!;
                const chave = `fila:${data}@${grupo.inicio}`;
                const ativo = selecionado === chave;
                const blocoPainel = blocosPainel.find((b) => b.chave === chave);
                const feitas = blocoPainel?.itens.filter((i) => i.concluido).length ?? 0;
                return (
                  <div key={`fila-${grupo.inicio}`} className={`calendario-event absolute z-10 overflow-hidden border ${ativo ? "border-transparent bg-[#7A5C4D] text-white shadow-[0_8px_20px_rgba(20,20,30,0.25)]" : "border-[rgba(20,20,24,0.08)] bg-[#EEF0F4]"}`} style={estiloDoLayout(layout)}>
                    <button type="button" aria-pressed={ativo} onClick={() => alternarSelecionado(chave)} className={`flex w-full items-baseline justify-between gap-2 border-b px-2 py-1 text-left ${ativo ? "border-white/20 bg-white/10" : "border-[rgba(20,20,24,0.08)] bg-white/60"}`}>
                      <span className={`truncate text-[11px] font-bold ${ativo ? "text-white" : "text-[#1C1C1E]"}`}>{blocoPainel?.titulo ?? rotuloJanela(grupo.inicio, grupo.fimJanela)}</span>
                      <span className={`shrink-0 text-[9px] ${ativo ? "text-[#F7ECE5]" : "text-[#66666D]"}`}>{feitas} de {grupo.itens.length} feitas</span>
                    </button>
                    <ol>
                      {grupo.itens.map((item, indice) => {
                        const agendamento = item.kind === "plano" ? tasks.find((t) => t.id === item.id) : undefined;
                        const avulsa = item.kind === "avulsa" ? standalone.find((a) => a.id === item.id) : undefined;
                        const concluido = item.kind === "plano" ? completedActionIds.has(item.id) : Boolean(avulsa?.concluida);
                        const abrir = () => (item.kind === "plano" ? onOpenAction(item.id) : onOpenStandaloneAction(item.id));
                        return (
                          <li key={`${item.kind}-${item.id}`} className="flex items-center gap-1.5 border-b border-border/50 px-2 last:border-b-0" style={{ height: 30 }}>
                            <span className="calendario-mono flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#F3E9E1] text-[9px] font-bold text-[#76574A]">{indice + 1}</span>
                            <button type="button" className={`min-w-0 flex-1 truncate text-left text-[11px] font-semibold ${concluido ? "line-through opacity-70" : ""}`} title={item.titulo} onClick={() => setSelecionado(chave)}>{item.titulo}</button>
                            {agendamento && !concluido && (
                              <TaskTimerButton agendamento={agendamento} pending={timerPendingId === item.id || completingActionId === item.id} className="h-5 w-5 shrink-0 justify-center px-0" onToggle={onToggleTimer} />
                            )}
                            <button type="button" aria-label={concluido ? "Concluído" : "Marcar como feito"} title={concluido ? "Concluído" : "Marcar como feito"} disabled={concluido || completingActionId === item.id}
                              onClick={() => (item.kind === "plano" ? onMarkActionDone(item.id) : onToggleStandaloneAction(item.id, !avulsa?.concluida))}
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[rgba(20,20,24,0.30)] bg-white/90 hover:border-[#7A5C4D]">
                              {completingActionId === item.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                            </button>
                            <button type="button" aria-label="Mais opções" title="Mais opções" onClick={abrir} className="shrink-0 text-muted-foreground">
                              <MoreHorizontal className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                );
              })}
              {tasks.filter((item) => !idsAgrupados.has(`plano:${item.id}`)).map((item) => {
                const task = taskById.get(item.tarefa_id);
                if (!task) return null;
                const completed = completedActionIds.has(item.id);
                const realMinutes = realMinutesByActionId.get(item.id) ?? null;
                const completing = completingActionId === item.id;
                const layout = layouts.get(`plano:${item.id}`)!;
                const compacto = item.duracao_minutos < 30;
                const mostrarTextoAcoes =
                  days.length <= 3 && !compacto && layout.laneCount === 1;
                const paddingAcoes = mostrarTextoAcoes
                  ? completed
                    ? "pr-32"
                    : "pr-[250px]"
                  : completed
                    ? "pr-12"
                    : "pr-[72px]";
                const inicio = hhmm(item.hora_inicio);
                const fim = horaFim(inicio, item.duracao_minutos);
                return (
                  <div
                    draggable
                    role="button"
                    tabIndex={0}
                    onClick={() => alternarSelecionado(`plano:${item.id}`)}
                    onKeyDown={(event) =>
                      openWithKeyboard(event, () =>
                        alternarSelecionado(`plano:${item.id}`),
                      )
                    }
                    onDragStart={(event) =>
                      drag(event, { kind: "acao", id: item.id })
                    }
                    key={item.id}
                    className={`calendario-event absolute z-10 cursor-pointer overflow-hidden border border-[rgba(20,20,24,0.08)] active:cursor-grabbing ${compacto ? "px-1.5 py-1" : "px-2.5 py-2"} ${selecionado === `plano:${item.id}` ? "border-transparent bg-[#7A5C4D] text-white shadow-[0_8px_20px_rgba(20,20,30,0.25)]" : completed ? "bg-[#F7ECE5] opacity-75" : "bg-[#EEF0F4]"} ${paddingAcoes}`}
                    style={estiloDoLayout(layout)}
                    title={`${inicio}–${fim} · ${task.descricao}. Clique para editar ou excluir; arraste para reagendar.`}
                  >
                    <div
                      className={`absolute right-6 flex items-center gap-1 ${compacto ? "top-1/2 -translate-y-1/2" : "top-1"}`}
                    >
                      {!completed && (
                        <TaskTimerButton
                          agendamento={item}
                          pending={timerPendingId === item.id || completing}
                          showLabel={mostrarTextoAcoes}
                          showElapsed={mostrarTextoAcoes}
                          className={
                            mostrarTextoAcoes
                              ? undefined
                              : "h-5 w-5 justify-center px-0"
                          }
                          onToggle={onToggleTimer}
                        />
                      )}
                      <button
                        type="button"
                        draggable={false}
                        disabled={
                          completed || completing || timerPendingId === item.id
                        }
                        aria-label={
                          completed ? "Execução concluída" : "Finalizar tarefa"
                        }
                        title={
                          completed ? "Execução concluída" : "Finalizar tarefa"
                        }
                        onPointerDown={(event) => event.stopPropagation()}
                        onClick={(event) => {
                          event.stopPropagation();
                          onMarkActionDone(item.id);
                        }}
                        onKeyDown={(event) => event.stopPropagation()}
                        className={`flex items-center justify-center gap-1 rounded-full border text-[9px] font-semibold ${mostrarTextoAcoes ? "h-6 px-1.5" : "h-5 w-5 px-0"} ${completed ? "border-[#7A5C4D] bg-[#7A5C4D] text-white" : "border-[rgba(20,20,24,0.30)] bg-white/90 text-[#1C1C1E] hover:border-[#7A5C4D]"}`}
                      >
                        {completing ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Check className="h-3 w-3" />
                        )}
                        {mostrarTextoAcoes && (
                          <span>
                            {completed
                              ? `Feito${realMinutes ? ` · ${formatDuracao(realMinutes)}` : ""}`
                              : item.cronometro_iniciado_em ||
                                  Number(item.cronometro_segundos ?? 0) > 0
                                ? "Finalizar"
                                : "Marcar feito"}
                          </span>
                        )}
                      </button>
                    </div>
                    <MoreHorizontal
                      className={`absolute right-1.5 h-3.5 w-3.5 text-muted-foreground ${compacto ? "top-1/2 -translate-y-1/2" : "top-1.5"}`}
                    />
                    {compacto ? (
                      <div className="flex h-full min-w-0 items-center gap-1.5 leading-none">
                        <span className="shrink-0 calendario-mono text-[9px] font-bold text-[#76574A]">
                          {inicio}
                        </span>
                        <span
                          className={`truncate text-[11px] font-semibold ${completed ? "line-through opacity-70" : ""}`}
                        >
                          {task.descricao}
                        </span>
                      </div>
                    ) : (
                      <>
                        <div className="calendario-mono text-[11px] text-[#76574A]">
                          {inicio}–{fim}
                        </div>
                        <div
                          className={`line-clamp-2 text-xs font-semibold ${completed ? "line-through opacity-70" : ""}`}
                        >
                          {task.descricao}
                        </div>
                        <div className="text-[10px] opacity-80">
                          {completed ? 1 : 0} de 1 feita
                        </div>
                      </>
                    )}
                  </div>
                );
              })}

              {standalone.filter((action) => !idsAgrupados.has(`avulsa:${action.id}`)).map((action) => {
                const start = action.hora_inicio as string;
                const duration = action.duracao_minutos as number;
                const layout = layouts.get(`avulsa:${action.id}`)!;
                const compacto = duration < 30;
                const mostrarTextoAcoes =
                  days.length <= 3 && !compacto && layout.laneCount === 1;
                const inicio = hhmm(start);
                const fim = horaFim(inicio, duration);
                return (
                  <div
                    draggable
                    role="button"
                    tabIndex={0}
                    onClick={() => alternarSelecionado(`avulsa:${action.id}`)}
                    onKeyDown={(event) =>
                      openWithKeyboard(event, () =>
                        alternarSelecionado(`avulsa:${action.id}`),
                      )
                    }
                    onDragStart={(event) =>
                      drag(event, { kind: "acao-avulsa", id: action.id })
                    }
                    key={action.id}
                    className={`calendario-event absolute z-10 cursor-pointer overflow-hidden border border-[rgba(20,20,24,0.08)] active:cursor-grabbing ${compacto ? "px-1.5 py-1" : "px-2.5 py-2"} ${mostrarTextoAcoes ? "pr-24" : "pr-12"} ${selecionado === `avulsa:${action.id}` ? "border-transparent bg-[#7A5C4D] text-white shadow-[0_8px_20px_rgba(20,20,30,0.25)]" : "bg-[#EEF0F4]"} ${action.concluida && selecionado !== `avulsa:${action.id}` ? "opacity-60" : ""}`}
                    style={estiloDoLayout(layout)}
                    title={`${inicio}–${fim} · ${action.descricao}. Clique para editar ou excluir; arraste para reagendar.`}
                  >
                    <button
                      type="button"
                      draggable={false}
                      aria-label={
                        action.concluida ? "Reabrir ação" : "Marcar como feito"
                      }
                      title={
                        action.concluida ? "Reabrir ação" : "Marcar como feito"
                      }
                      onClick={(event) => {
                        event.stopPropagation();
                        onToggleStandaloneAction(action.id, !action.concluida);
                      }}
                      onKeyDown={(event) => event.stopPropagation()}
                      className={`absolute right-6 flex items-center justify-center gap-1 rounded-full border border-[rgba(20,20,24,0.30)] bg-white/90 text-[9px] font-semibold text-[#4A342A] ${compacto ? "top-1/2 h-5 w-5 -translate-y-1/2 px-0" : "top-1 h-6 px-1.5"}`}
                    >
                      <Check className="h-3 w-3" />
                      {mostrarTextoAcoes && (
                        <span>{action.concluida ? "Feito" : "Marcar feito"}</span>
                      )}
                    </button>
                    <MoreHorizontal
                      className={`absolute right-1.5 h-3.5 w-3.5 text-muted-foreground ${compacto ? "top-1/2 -translate-y-1/2" : "top-1.5"}`}
                    />
                    {compacto ? (
                      <div className="flex h-full min-w-0 items-center gap-1.5 leading-none">
                        <span className="shrink-0 calendario-mono text-[9px] font-bold text-[#4A342A]">
                          {inicio}
                        </span>
                        <span
                          className={`truncate text-[11px] font-semibold ${action.concluida ? "line-through" : ""}`}
                        >
                          {action.descricao}
                        </span>
                      </div>
                    ) : (
                      <>
                        <div className="calendario-mono text-[11px] text-[#4A342A]">
                          {inicio}–{fim}
                        </div>
                        <div
                          className={`line-clamp-2 text-xs font-semibold ${action.concluida ? "line-through" : ""}`}
                        >
                          {action.descricao}
                        </div>
                        <div className="text-[10px] opacity-80">
                          {action.concluida ? 1 : 0} de 1 feita
                        </div>
                      </>
                    )}
                  </div>
                );
              })}

              {fixed.map((commitment) => {
                const start = minutesOf(commitment.hora_inicio);
                const end = minutesOf(commitment.hora_fim);
                const duration = Math.max(1, end - start);
                const layout = layouts.get(`compromisso:${commitment.id}`)!;
                const compacto = duration < 30;
                const mostrarTextoAcoes =
                  commitment.recorrencia === "nenhuma" &&
                  days.length <= 3 &&
                  !compacto &&
                  layout.laneCount === 1;
                const inicio = hhmm(commitment.hora_inicio);
                const fim = hhmm(commitment.hora_fim);
                return (
                  <div
                    draggable
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      alternarSelecionado(`compromisso:${commitment.id}`)
                    }
                    onKeyDown={(event) =>
                      openWithKeyboard(event, () =>
                        alternarSelecionado(`compromisso:${commitment.id}`),
                      )
                    }
                    onDragStart={(event) =>
                      drag(event, { kind: "compromisso", id: commitment.id })
                    }
                    key={commitment.id}
                    className={`calendario-event absolute z-10 cursor-pointer overflow-hidden border border-[rgba(20,20,24,0.08)] active:cursor-grabbing ${compacto ? "px-1.5 py-1" : "px-2.5 py-2"} ${mostrarTextoAcoes ? "pr-24" : commitment.recorrencia === "nenhuma" ? "pr-12" : "pr-6"} ${selecionado === `compromisso:${commitment.id}` ? "border-transparent bg-[#7A5C4D] text-white shadow-[0_8px_20px_rgba(20,20,30,0.25)]" : "bg-[#F3E9E1]"} ${commitment.concluido && selecionado !== `compromisso:${commitment.id}` ? "opacity-60" : ""}`}
                    style={estiloDoLayout(layout)}
                    title={`${inicio}–${fim} · ${commitment.titulo}. Clique para editar ou excluir; arraste para reagendar.`}
                  >
                    {commitment.recorrencia === "nenhuma" && (
                      <button
                        type="button"
                        draggable={false}
                        aria-label={
                          commitment.concluido
                            ? "Reabrir compromisso"
                            : "Marcar como feito"
                        }
                        title={
                          commitment.concluido
                            ? "Reabrir compromisso"
                            : "Marcar como feito"
                        }
                        onClick={(event) => {
                          event.stopPropagation();
                          onToggleCommitment(
                            commitment,
                            !commitment.concluido,
                          );
                        }}
                        onKeyDown={(event) => event.stopPropagation()}
                        className={`absolute right-6 flex items-center justify-center gap-1 rounded-full border border-[rgba(20,20,24,0.30)] bg-white/90 text-[9px] font-semibold text-[#76574A] ${compacto ? "top-1/2 h-5 w-5 -translate-y-1/2 px-0" : "top-1 h-6 px-1.5"}`}
                      >
                        <Check className="h-3 w-3" />
                        {mostrarTextoAcoes && (
                          <span>
                            {commitment.concluido ? "Feito" : "Marcar feito"}
                          </span>
                        )}
                      </button>
                    )}
                    <MoreHorizontal
                      className={`absolute right-1.5 h-3.5 w-3.5 text-muted-foreground ${compacto ? "top-1/2 -translate-y-1/2" : "top-1.5"}`}
                    />
                    {compacto ? (
                      <div className="flex h-full min-w-0 items-center gap-1.5 leading-none">
                        <span className="shrink-0 calendario-mono text-[9px] font-bold text-[#76574A]">
                          {inicio}
                        </span>
                        <span
                          className={`truncate text-[11px] font-semibold ${commitment.concluido ? "line-through" : ""}`}
                        >
                          {commitment.titulo}
                        </span>
                      </div>
                    ) : (
                      <>
                        <div className="calendario-mono text-[11px] text-[#76574A]">
                          {inicio}–{fim}
                        </div>
                        <div
                          className={`line-clamp-2 text-xs font-semibold ${commitment.concluido ? "line-through" : ""}`}
                        >
                          {commitment.titulo}
                        </div>
                        <div className="text-[10px] opacity-80">
                          {commitment.concluido ? 1 : 0} de 1 feita ·{" "}
                          {commitment.area}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}

              {google.map((block) => {
                const layout = layouts.get(`google:${block.id}`)!;
                const inicio = hhmm(block.hora_inicio);
                const fim = hhmm(block.hora_fim);
                return (
                  <div
                    key={block.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={selecionado === `google:${block.id}`}
                    onClick={() => alternarSelecionado(`google:${block.id}`)}
                    onKeyDown={(event) =>
                      openWithKeyboard(event, () =>
                        alternarSelecionado(`google:${block.id}`),
                      )
                    }
                    className={`calendario-event absolute z-[5] cursor-pointer overflow-hidden border border-dashed px-1.5 py-1 ${selecionado === `google:${block.id}` ? "border-transparent bg-[#7A5C4D] text-white" : "border-[rgba(20,20,24,0.25)] bg-[#F7F7F8]/80"}`}
                    style={estiloDoLayout(layout)}
                    title={`${inicio}–${fim} · Ocupado no Google Agenda (horário reservado)`}
                  >
                    <div className="calendario-mono text-[9px] uppercase tracking-[0.12em] text-[#66666D]">
                      {inicio}–{fim} · Google
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <div className="border-t border-[rgba(20,20,24,0.09)] p-3 text-center text-[11px] text-[#66666D]">
        Inicie o cronômetro ao começar, pause quando necessário e finalize para
        registrar o tempo real. Também é possível arrastar o bloco para outro
        horário.
      </div>
    </div>
    <PainelBloco
      bloco={blocoSelecionado}
      onFechar={() => setSelecionado(null)}
      onConcluirItem={concluirItemPainel}
      onAbrirItem={abrirItemPainel}
    />
    </>
  );
}
