import { useMemo, useState, type DragEvent } from "react";
import type { Agendamento } from "@/lib/agenda";
import type { Compromisso } from "@/hooks/useCompromissos";
import type { ActionItem } from "@/hooks/useActions";
import type { GoogleBusyBlock } from "@/hooks/useGoogleCalendar";
import type { Tarefa } from "@/lib/metas";
import { hhmm, horaFim, horarioEmMinutos, minutosEmHorario } from "@/lib/agenda";
import {
  MINUTOS_SEM_CHOQUE,
  avisoDeExcesso,
  blocosDoDia,
  choquesDoDia,
  textoDoChoque,
  type TarefaDoBloco,
} from "@/lib/blocosCalendario";
import {
  ConteudoBloco,
  PainelBloco,
  type BlocoSelecionado,
  type ItemPainelBloco,
} from "@/components/calendar/PainelBloco";

const PRIMEIRA_HORA = 6;
const ULTIMA_HORA = 22;
const PX_POR_HORA = 72;
/** 30 minutos: a mesma distância mínima que separa um bloco do seguinte. */
const ALTURA_MINIMA = PX_POR_HORA / 2;

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

type Tipo = "tarefas" | "compromisso" | "google";
type BlocoGrade = BlocoSelecionado & {
  tipo: Tipo;
  minInicio: number;
  minFim: number;
  coluna: number;
  colunas: number;
};

type TarefaGrade = TarefaDoBloco & {
  kind: "plano" | "avulsa";
  id: string;
  concluido: boolean;
  agendamento: Agendamento | null;
};

type DragData = { kind: "plano" | "avulsa" | "compromisso"; id: string };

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
  onUndoAction: (id: string) => void;
  onToggleTimer: (agendamento: Agendamento) => void;
  onToggleStandaloneAction: (id: string, concluida: boolean) => void;
  /** Recebe o compromisso inteiro: a conclusao e gravada por OCORRENCIA,
   *  e a chave dela (serie + data original) nao cabe num id so. */
  onToggleCommitment: (compromisso: Compromisso, concluido: boolean) => void;
};

/** Blocos que dividem espaço na tela ficam lado a lado, nunca um sobre o outro. */
function distribuirColunas(blocos: BlocoGrade[]): BlocoGrade[] {
  const fimVisual = (b: BlocoGrade) => Math.max(b.minFim, b.minInicio + 30);
  const ordenados = [...blocos].sort(
    (a, b) => a.minInicio - b.minInicio || b.minFim - a.minFim,
  );
  let grupo: BlocoGrade[] = [];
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

/**
 * Calendário em blocos: as tarefas da mesma hora viram um bloco só, com nome,
 * e a lista delas abre ao lado. Compromisso continua separado, porque tem
 * hora marcada com outra pessoa.
 */
export function HourlyCalendarGrid({
  days,
  agendamentos,
  acoesAvulsas,
  compromissos,
  googleBusy = [],
  taskById,
  completedActionIds,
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
  onUndoAction,
  onToggleTimer,
  onToggleStandaloneAction,
  onToggleCommitment,
}: Props) {
  const [selecionado, setSelecionado] = useState<string | null>(null);

  const porDia = useMemo(
    () =>
      days.map((day) => {
        const data = iso(day);
        const tarefas: TarefaGrade[] = [];
        agendamentos.forEach((item) => {
          const task = item.data === data ? taskById.get(item.tarefa_id) : undefined;
          if (!task) return;
          const inicio = hhmm(item.hora_inicio);
          tarefas.push({
            kind: "plano",
            tipo: "plano",
            id: item.id,
            inicio,
            fim: horaFim(inicio, item.duracao_minutos),
            titulo: task.descricao,
            plano: task.plano,
            ordem: task.ordem,
            impacto: task.impacto,
            esforco: task.esforco,
            concluido: completedActionIds.has(item.id),
            agendamento: item,
          });
        });
        acoesAvulsas.forEach((item) => {
          if (item.data_agendada !== data || !item.hora_inicio || !item.duracao_minutos) return;
          const inicio = hhmm(item.hora_inicio);
          tarefas.push({
            kind: "avulsa",
            tipo: "avulsa",
            id: item.id,
            inicio,
            fim: horaFim(inicio, item.duracao_minutos),
            titulo: item.descricao,
            plano: null,
            impacto: item.impacto,
            esforco: item.esforco,
            concluido: item.concluida,
            agendamento: null,
          });
        });

        const base = { data, coluna: 0, colunas: 1, minInicio: 0, minFim: 0 };
        const blocos: BlocoGrade[] = blocosDoDia(tarefas).map((bloco) => ({
          ...base,
          tipo: "tarefas",
          chave: `tarefas:${data}@${bloco.inicio}`,
          inicio: bloco.inicio,
          fim: bloco.fim,
          titulo: bloco.titulo,
          aviso: avisoDeExcesso(bloco),
          itens: bloco.itens.map((item) => ({
            id: `${item.kind}:${item.id}`,
            titulo: item.titulo,
            concluido: item.concluido,
            podeConcluir: true,
            pendente: completingActionId === item.id || timerPendingId === item.id,
            hora: bloco.itens.length > 1 ? item.inicio : null,
            agendamento: item.agendamento,
            arrastavel: true,
          })),
        }));
        compromissos
          .filter((item) => item.data === data)
          .forEach((item) =>
            blocos.push({
              ...base,
              tipo: "compromisso",
              chave: `compromisso:${item.id}`,
              inicio: hhmm(item.hora_inicio),
              fim: hhmm(item.hora_fim),
              titulo: item.titulo,
              itens: [
                {
                  id: `compromisso:${item.id}`,
                  titulo: item.titulo,
                  concluido: item.concluido,
                  podeConcluir: true,
                  arrastavel: true,
                },
              ],
            }),
          );
        googleBusy
          .filter((item) => item.data === data)
          .forEach((item) =>
            blocos.push({
              ...base,
              tipo: "google",
              chave: `google:${item.id}`,
              inicio: hhmm(item.hora_inicio),
              fim: hhmm(item.hora_fim),
              titulo: "Ocupado no Google",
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

        blocos.forEach((bloco) => {
          bloco.minInicio = horarioEmMinutos(bloco.inicio);
          bloco.minFim = horarioEmMinutos(bloco.fim);
        });
        const choques = choquesDoDia(
          blocos.filter((b) => b.minFim - b.minInicio > MINUTOS_SEM_CHOQUE),
        );
        blocos.forEach((bloco) => {
          const outros = choques.get(bloco.chave);
          bloco.choque = outros ? textoDoChoque(outros) : null;
        });
        return { data, day, blocos: distribuirColunas(blocos) };
      }),
    [
      days,
      agendamentos,
      acoesAvulsas,
      compromissos,
      googleBusy,
      taskById,
      completedActionIds,
      completingActionId,
      timerPendingId,
    ],
  );

  const todos = porDia.flatMap((dia) => dia.blocos);
  const primeiraHora = Math.min(
    PRIMEIRA_HORA,
    ...todos.map((b) => Math.floor(b.minInicio / 60)),
  );
  const ultimaHora = Math.min(
    24,
    Math.max(
      ULTIMA_HORA,
      ...todos.map((b) => Math.ceil(Math.max(b.minFim, b.minInicio + 30) / 60)),
    ),
  );
  const horas = Array.from(
    { length: ultimaHora - primeiraHora },
    (_, i) => primeiraHora + i,
  );
  const topo = (minutos: number) => ((minutos - primeiraHora * 60) / 60) * PX_POR_HORA;
  const altura = horas.length * PX_POR_HORA;

  const blocoEscolhido = todos.find((bloco) => bloco.chave === selecionado) ?? null;
  // Na tela larga o painel nunca fica vazio: mostra o bloco de agora ou o
  // próximo. No celular ele só sobe quando ela toca em um bloco.
  const agora = new Date();
  const hoje = iso(agora);
  const minutoAtual = agora.getHours() * 60 + agora.getMinutes();
  const blocoSugerido =
    todos.find(
      (b) =>
        b.tipo !== "google" &&
        (b.data > hoje || (b.data === hoje && b.minFim > minutoAtual)),
    ) ??
    todos[0] ??
    null;
  const blocoNoPainel = blocoEscolhido ?? blocoSugerido;

  const separar = (item: ItemPainelBloco) => item.id.split(/:(.+)/) as [string, string];
  const acoes = {
    onConcluirItem: (item: ItemPainelBloco) => {
      const [kind, id] = separar(item);
      if (kind === "plano") (item.concluido ? onUndoAction : onMarkActionDone)(id);
      else if (kind === "avulsa") onToggleStandaloneAction(id, !item.concluido);
      else if (kind === "compromisso") {
        const compromisso = compromissos.find((c) => c.id === id);
        if (compromisso) onToggleCommitment(compromisso, !item.concluido);
      }
    },
    onAbrirItem: (item: ItemPainelBloco) => {
      const [kind, id] = separar(item);
      if (kind === "plano") onOpenAction(id);
      else if (kind === "avulsa") onOpenStandaloneAction(id);
      else if (kind === "compromisso") onOpenCommitment(id);
    },
    onAlternarTimer: onToggleTimer,
    onArrastarItem: (event: DragEvent, item: ItemPainelBloco) => {
      const [kind, id] = separar(item);
      event.dataTransfer.setData("application/json", JSON.stringify({ kind, id }));
    },
  };

  const soltar = (event: DragEvent<HTMLDivElement>, data: string) => {
    event.preventDefault();
    const y = event.clientY - event.currentTarget.getBoundingClientRect().top;
    const minutos =
      primeiraHora * 60 + Math.max(0, Math.floor(y / (PX_POR_HORA / 2))) * 30;
    const hora = minutosEmHorario(minutos);
    try {
      const item = JSON.parse(
        event.dataTransfer.getData("application/json"),
      ) as DragData;
      if (item.kind === "plano") onMoveAction(item.id, data, hora);
      else if (item.kind === "avulsa") onMoveStandaloneAction(item.id, data, hora);
      else if (item.kind === "compromisso") onMoveCommitment(item.id, data, hora);
    } catch {
      // Arrastes externos são ignorados.
    }
  };

  return (
    <>
    {todos.some((bloco) => bloco.choque) && (
      <p className="flex items-center gap-2 text-[12px] text-[#7D1D22]">
        <span aria-hidden="true" className="h-3 w-4 shrink-0 rounded-[4px] border-2 border-[#A1262C]" />
        Contorno vermelho é choque de horário. Toque no bloco para ver com o quê.
      </p>
    )}
    <div className="flex items-start gap-4">
      <section
        aria-label="Calendário"
        className="calendario-grid min-w-0 flex-1 overflow-x-auto"
      >
        <div className="flex" style={{ minWidth: days.length === 1 ? 280 : 560 }}>
          <div className="w-11 shrink-0">
            <div className="h-12 border-b border-[rgba(20,20,24,0.09)]" />
            <div className="relative" style={{ height: altura }}>
              {horas.map((hora) => (
                <div
                  key={hora}
                  className="calendario-mono absolute right-2 text-[10px] text-[#55555C]"
                  style={{ top: topo(hora * 60) + 2 }}
                >
                  {hora}h
                </div>
              ))}
            </div>
          </div>

          {porDia.map(({ data, day, blocos }) => (
            <div
              key={data}
              className="min-w-0 flex-1 border-l border-[rgba(20,20,24,0.09)]"
            >
              <button
                type="button"
                title="Novo compromisso neste dia"
                onClick={() => onOpenDay(data)}
                className={`calendario-day flex h-12 w-full items-center justify-center border-b border-[rgba(20,20,24,0.09)] text-[16px] hover:bg-[#F7ECE5] ${data === hoje ? "text-[#76574A]" : ""}`}
              >
                <span className="capitalize">
                  {day.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")}
                </span>
                &nbsp;{day.getDate()}
                {data === hoje && (
                  <span className="calendario-mono ml-2 rounded-full bg-[#7A5C4D] px-2 py-0.5 text-[9px] uppercase text-white">
                    Hoje
                  </span>
                )}
              </button>
              <div
                className="relative"
                style={{ height: altura }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => soltar(event, data)}
              >
                {horas.map((hora) => (
                  <div
                    key={hora}
                    className="pointer-events-none absolute inset-x-0 border-t border-[rgba(20,20,24,0.06)]"
                    style={{ top: topo(hora * 60) }}
                  />
                ))}
                {blocos.map((bloco) => {
                  const ativo = bloco.chave === blocoNoPainel?.chave;
                  const px = Math.max(
                    ALTURA_MINIMA,
                    ((bloco.minFim - bloco.minInicio) / 60) * PX_POR_HORA,
                  ) - 3;
                  const alto = px >= 44;
                  const feitas = bloco.itens.filter((i) => i.concluido).length;
                  const tudoFeito = feitas === bloco.itens.length;
                  const largura = 100 / bloco.colunas;
                  const sozinho = bloco.itens.length === 1 ? bloco.itens[0] : null;
                  const fundo =
                    bloco.tipo === "compromisso"
                      ? "bg-[#DFE8DF] text-[#22422F]"
                      : bloco.tipo === "google"
                        ? "border-dashed bg-[#F7F7F8] text-[#55555C]"
                        : "bg-[#EEF0F4] text-[#1C1C1E]";
                  return (
                    <button
                      key={bloco.chave}
                      type="button"
                      aria-pressed={ativo}
                      draggable={Boolean(sozinho?.arrastavel)}
                      onDragStart={(event) =>
                        sozinho && acoes.onArrastarItem(event, sozinho)
                      }
                      onClick={() => setSelecionado(bloco.chave)}
                      title={`${bloco.inicio} às ${bloco.fim} · ${bloco.titulo}`}
                      className={`calendario-event absolute flex flex-col items-start overflow-hidden border px-2 text-left ${alto ? "justify-start py-1.5" : "justify-center"} ${
                        bloco.choque
                          ? "border-2 border-[#A1262C]"
                          : "border-[rgba(20,20,24,0.10)]"
                      } ${fundo} ${ativo ? "xl:bg-[#7A5C4D] xl:text-white xl:shadow-[0_8px_20px_rgba(20,20,30,0.25)]" : ""}`}
                      style={{
                        top: topo(bloco.minInicio) + 1,
                        height: px,
                        left: `calc(${bloco.coluna * largura}% + 4px)`,
                        width: `calc(${largura}% - 8px)`,
                      }}
                    >
                      <span
                        className={`w-full truncate text-[12px] font-bold leading-tight ${tudoFeito ? "line-through opacity-70" : ""}`}
                      >
                        {bloco.titulo}
                      </span>
                      {alto && (
                        <span className="w-full truncate text-[11px] opacity-80">
                          {bloco.tipo === "tarefas"
                            ? `${feitas} de ${bloco.itens.length} ${bloco.itens.length === 1 ? "feita" : "feitas"}`
                            : bloco.tipo === "google"
                              ? "Google Agenda"
                              : tudoFeito
                                ? "Compromisso feito"
                                : "Compromisso"}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <aside
        aria-label="Tarefas do bloco"
        className="calendario-card sticky top-20 hidden max-h-[calc(100dvh-100px)] w-[300px] shrink-0 overflow-y-auto p-4 xl:block"
      >
        {blocoNoPainel ? (
          <ConteudoBloco bloco={blocoNoPainel} {...acoes} />
        ) : (
          <p className="text-[12px] text-[#66666D]">Nenhum bloco neste período.</p>
        )}
      </aside>
      <PainelBloco
        bloco={blocoEscolhido}
        onFechar={() => setSelecionado(null)}
        soTelaPequena
        {...acoes}
      />
    </div>
    </>
  );
}
