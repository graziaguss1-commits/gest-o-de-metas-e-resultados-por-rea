import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Star, Target } from "lucide-react";
import { useAgendaPeriodo } from "@/hooks/useAgendaDoDia";
import { useMetas } from "@/hooks/useMetas";
import { useMotivosBloco } from "@/hooks/useMotivosBloco";
import { usePlanejamentoSemanal } from "@/hooks/usePlanejamentoSemanal";
import { formatTotalHoras, horarioEmMinutos } from "@/lib/agenda";
import {
  MINUTOS_MINIMOS_BLOCO,
  MINUTOS_SEM_CHOQUE,
  avisoDeExcesso,
  blocosDoDia,
  choquesDoDia,
  distribuirColunas,
  textoDoChoque,
  type PosicaoNaGrade,
} from "@/lib/blocosCalendario";
import {
  PainelBloco,
  type BlocoSelecionado,
  type ItemPainelBloco,
} from "@/components/calendar/PainelBloco";
import { ordenarFilaSemana } from "@/lib/fase2";
import { isoLocal } from "@/lib/hoje";
import { formatProgresso, percentualAtingido } from "@/lib/metas";
import { resumoPlanejadosSemana } from "@/lib/motivos";

export type ItemFila = {
  id: string;
  descricao: string;
  area: string;
  plano: string;
  impacto: number;
  esforco: number;
};

/**
 * Fila da semana numerada por impacto, com a capacidade dentro dos 70%.
 * Mesma leitura nas etapas Escolher e Agendar: o que entra, em que ordem,
 * e quanto da semana planejável isso ocupa.
 */
export function FilaSemanaPanel({
  tarefas,
  minutosPlanejados,
  minutosPlanejaveis,
  dentroDos70,
}: {
  tarefas: ItemFila[];
  minutosPlanejados: number;
  minutosPlanejaveis: number;
  dentroDos70: boolean;
}) {
  const fila = ordenarFilaSemana(tarefas);
  const pct =
    minutosPlanejaveis > 0
      ? Math.min(100, Math.round((minutosPlanejados / minutosPlanejaveis) * 100))
      : 0;
  return (
    <section aria-label="Na sua semana" className="semana-card p-4">
      <div className="text-center">
        <h2 className="text-[12px] font-bold">Na sua semana</h2>
        <div className="semana-title my-2 text-[24px] leading-none">
          {fila.length}
        </div>
        <p className="text-[12px] text-[#4A4A50]">
          {fila.length === 0
            ? "Nenhuma ação escolhida ainda."
            : fila.length === 1
              ? "ação na fila, por impacto."
              : "ações na fila, por impacto."}
        </p>
      </div>
      <p className="mt-4 border-t border-[rgba(20,20,24,0.08)] pt-4 text-[12px] text-[#66666D]">
        Alto impacto e baixo esforço primeiro. Se interromper, volte para o
        próximo item da fila.
      </p>
      {fila.length === 0 ? (
        <p className="mt-4 text-[12px] text-[#66666D]">
          Nenhuma ação escolhida ainda. Ligue o interruptor de uma ação e ela
          entra aqui na ordem de execução.
        </p>
      ) : (
        <ol className="mt-4 space-y-3">
          {fila.map((tarefa, indice) => (
            <li key={tarefa.id} className="flex items-start gap-3">
              <span className="semana-mono shrink-0 pt-0.5 text-[12px] text-[#76574A]">
                {String(indice + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] font-semibold leading-snug">
                  {tarefa.descricao}
                </span>
                <span className="mt-0.5 block text-[11px] text-[#66666D]">
                  {tarefa.area} · {tarefa.plano}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="semana-mono block text-[13px] leading-none text-[#76574A]">
                  {tarefa.impacto}
                </span>
                <span className="semana-mono mt-1 block text-[10px] uppercase tracking-[0.12em] text-[#66666D]">
                  impacto
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="mt-5 border-t border-[rgba(20,20,24,0.08)] pt-4">
        <div className="flex items-baseline justify-between gap-3 text-[12px]">
          <span className="font-semibold">Capacidade da semana</span>
          <span className="semana-mono text-[12px] text-[#66666D]">
            {formatTotalHoras(minutosPlanejados)} de{" "}
            {formatTotalHoras(minutosPlanejaveis)}
          </span>
        </div>
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-[rgba(20,20,24,0.08)]"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Capacidade planejável da semana ocupada"
        >
          <div
            className="h-full rounded-full bg-[linear-gradient(135deg,#8B6B5B,#6D5043)]"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-2 text-[12px] text-[#66666D]">
          {dentroDos70
            ? "Dentro dos 70%. Margem para o inesperado."
            : "Acima dos 70% em algum dia. Reagende ou reduza para o tempo caber."}
        </p>
      </div>
    </section>
  );
}

export type BlocoGradeSemana = {
  id: string;
  data: string;
  inicio: string;
  fim: string;
  titulo: string;
  tipo: "acao" | "compromisso";
  /** Origem para concluir pelo painel, sem banco novo. */
  origem?: "plano" | "avulsa" | "compromisso" | "bloqueio" | "google";
  plano?: string | null;
  ordem?: number | null;
  impacto?: number | null;
  esforco?: number | null;
  duracaoMinutos?: number;
  concluido?: boolean;
  podeConcluir?: boolean;
};

const NOMES_DIAS = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
];

const PX_POR_HORA = 48;

type BlocoDaSemana = BlocoSelecionado &
  PosicaoNaGrade & { tipo: "tarefas" | "compromisso" | "bloqueio" | "google" };

const horaCurta = (hora: string) => {
  const [h, m] = hora.split(":");
  return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
};

/**
 * Grade da semana: sete dias lado a lado na mesma régua de horas, com os
 * mesmos blocos com nome do Calendário. Espaço vazio na grade é tempo livre
 * de verdade. Na tela estreita cada dia vira uma lista que abre e fecha.
 */
export function GradeSemana({
  dias,
  blocos,
  limiteDiario,
  onConcluirItem,
}: {
  dias: Date[];
  blocos: BlocoGradeSemana[];
  /** Minutos planejáveis por dia; acima disso o total fica em vermelho. */
  limiteDiario: number;
  onConcluirItem?: (item: BlocoGradeSemana) => void;
}) {
  const [selecionado, setSelecionado] = useState<string | null>(null);

  const semana = useMemo(
    () =>
      dias.map((dia, indice) => {
        const data = isoLocal(dia);
        const doDia = blocos.filter((bloco) => bloco.data === data);
        const base = { data, coluna: 0, colunas: 1, minInicio: 0, minFim: 0 };
        const paraPainel = (item: BlocoGradeSemana, hora: string | null) => ({
          id: item.id,
          titulo: item.titulo,
          concluido: Boolean(item.concluido),
          podeConcluir: Boolean(item.podeConcluir),
          hora,
        });
        const lista: BlocoDaSemana[] = blocosDoDia(
          doDia
            .filter((bloco) => bloco.tipo === "acao")
            .map((bloco) => ({
              tipo: "plano" as const,
              inicio: bloco.inicio,
              fim: bloco.fim,
              titulo: bloco.titulo,
              plano: bloco.plano,
              ordem: bloco.ordem,
              impacto: bloco.impacto,
              esforco: bloco.esforco,
              original: bloco,
            })),
        ).map((bloco) => ({
          ...base,
          tipo: "tarefas",
          chave: `tarefas:${data}@${bloco.inicio}`,
          inicio: bloco.inicio,
          fim: bloco.fim,
          titulo: bloco.titulo,
          aviso: avisoDeExcesso(bloco),
          itens: bloco.itens.map((item) =>
            paraPainel(item.original, bloco.itens.length > 1 ? item.inicio : null),
          ),
        }));
        doDia
          .filter((bloco) => bloco.tipo === "compromisso")
          .forEach((bloco) =>
            lista.push({
              ...base,
              tipo:
                bloco.origem === "google" || bloco.origem === "bloqueio"
                  ? bloco.origem
                  : "compromisso",
              chave: `${bloco.origem}:${bloco.id}`,
              inicio: bloco.inicio,
              fim: bloco.fim,
              titulo: bloco.titulo,
              itens: [paraPainel(bloco, null)],
            }),
          );
        lista.forEach((bloco) => {
          bloco.minInicio = horarioEmMinutos(bloco.inicio);
          bloco.minFim = horarioEmMinutos(bloco.fim);
        });
        const choques = choquesDoDia(
          lista.filter((b) => b.minFim - b.minInicio > MINUTOS_SEM_CHOQUE),
        );
        lista.forEach((bloco) => {
          const outros = choques.get(bloco.chave);
          bloco.choque = outros ? textoDoChoque(outros) : null;
        });
        return {
          data,
          dia,
          nome: NOMES_DIAS[indice],
          minutos: doDia.filter((item) => item.origem !== "bloqueio").reduce(
            (total, item) =>
              total + horarioEmMinutos(item.fim) - horarioEmMinutos(item.inicio),
            0,
          ),
          blocos: distribuirColunas(lista),
        };
      }),
    [dias, blocos],
  );

  const todos = semana.flatMap((dia) => dia.blocos);
  const primeiraHora = Math.min(6, ...todos.map((b) => Math.floor(b.minInicio / 60)));
  const ultimaHora = Math.min(
    24,
    Math.max(
      22,
      ...todos.map((b) =>
        Math.ceil(Math.max(b.minFim, b.minInicio + MINUTOS_MINIMOS_BLOCO) / 60),
      ),
    ),
  );
  const horas = Array.from(
    { length: ultimaHora - primeiraHora },
    (_, i) => primeiraHora + i,
  );
  const topo = (minutos: number) => ((minutos - primeiraHora * 60) / 60) * PX_POR_HORA;
  const altura = horas.length * PX_POR_HORA;
  const hoje = isoLocal(new Date());
  const escolhido = todos.find((bloco) => bloco.chave === selecionado) ?? null;

  const concluir = (item: ItemPainelBloco) => {
    const original = blocos.find(
      (bloco) => bloco.id === item.id && bloco.data === escolhido?.data,
    );
    if (original) onConcluirItem?.(original);
  };

  const cores = (bloco: BlocoDaSemana, ativo: boolean) =>
    ativo
      ? "border-transparent bg-[#7A5C4D] text-white"
      : `${
          bloco.tipo === "compromisso"
            ? "bg-[#DFE8DF] text-[#22422F]"
            : bloco.tipo === "bloqueio"
              ? "text-[#4A4A50] bg-[repeating-linear-gradient(135deg,#E4E4E7_0_6px,#EDEDEF_6px_12px)]"
            : bloco.tipo === "google"
              ? "border-dashed bg-[#F7F7F8] text-[#55555C]"
              : "bg-[#EEF0F4] text-[#1C1C1E]"
        } ${bloco.choque ? "border-[#A1262C] ring-1 ring-[#A1262C]" : "border-[rgba(20,20,24,0.10)]"}`;
  const total = (minutos: number) => (
    <span
      className={`semana-mono text-[10px] ${minutos > limiteDiario ? "font-bold text-[#A1262C]" : "text-[#55555C]"}`}
      title={
        minutos > limiteDiario
          ? `Passa do limite de ${formatTotalHoras(limiteDiario)} por dia`
          : `Dentro do limite de ${formatTotalHoras(limiteDiario)} por dia`
      }
    >
      {formatTotalHoras(minutos)}
    </span>
  );

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#55555C]">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-3 rounded-[4px] border border-[rgba(20,20,24,0.15)] bg-[#EEF0F4]" />
          Tarefas
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-3 rounded-[4px] border border-[rgba(20,20,24,0.15)] bg-[#DFE8DF]" />
          Compromisso
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-3 rounded-[4px] border-2 border-[#A1262C]" />
          Choque de horário
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3 w-3 rounded-[4px] border border-[rgba(20,20,24,0.15)] bg-[#E4E4E7]" />
          Bloqueado
        </span>
        <span>
          <strong className="text-[#A1262C]">Total em vermelho</strong>: passa de{" "}
          {formatTotalHoras(limiteDiario)} no dia
        </span>
      </div>

      {/* Tela larga: semana inteira na mesma regua. */}
      <div className="hidden overflow-hidden rounded-[14px] border border-[rgba(20,20,24,0.09)] bg-white lg:flex">
        <div className="w-9 shrink-0">
          <div className="h-12 border-b border-[rgba(20,20,24,0.09)]" />
          <div className="relative" style={{ height: altura }}>
            {horas.map((hora) => (
              <span
                key={hora}
                className="semana-mono absolute right-1.5 text-[10px] text-[#55555C]"
                style={{ top: topo(hora * 60) + 1 }}
              >
                {hora}h
              </span>
            ))}
          </div>
        </div>
        {semana.map((dia) => (
          <div
            key={dia.data}
            className="min-w-0 flex-1 border-l border-[rgba(20,20,24,0.09)]"
          >
            <div
              className={`flex h-12 flex-col items-center justify-center border-b border-[rgba(20,20,24,0.09)] ${dia.data === hoje ? "bg-[#F7ECE5]" : ""}`}
            >
              <span className="text-[12px] font-bold">
                {dia.nome.slice(0, 3)} {dia.dia.getDate()}
              </span>
              {total(dia.minutos)}
            </div>
            <div className="relative" style={{ height: altura }}>
              {horas.map((hora) => (
                <div
                  key={hora}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 border-t border-[rgba(20,20,24,0.06)]"
                  style={{ top: topo(hora * 60) }}
                />
              ))}
              {dia.blocos.map((bloco) => {
                const px =
                  (Math.max(MINUTOS_MINIMOS_BLOCO, bloco.minFim - bloco.minInicio) / 60) *
                    PX_POR_HORA -
                  2;
                const feitas = bloco.itens.filter((i) => i.concluido).length;
                const largura = 100 / bloco.colunas;
                return (
                  <button
                    key={bloco.chave}
                    type="button"
                    aria-pressed={bloco.chave === selecionado}
                    title={`${horaCurta(bloco.inicio)} às ${horaCurta(bloco.fim)} · ${bloco.titulo}`}
                    onClick={() => setSelecionado(bloco.chave)}
                    className={`absolute flex flex-col overflow-hidden rounded-[7px] border px-1.5 text-left transition hover:brightness-95 ${px >= 38 ? "justify-start py-1" : "justify-center"} ${cores(bloco, bloco.chave === selecionado)}`}
                    style={{
                      top: topo(bloco.minInicio) + 1,
                      height: px,
                      left: `calc(${bloco.coluna * largura}% + 2px)`,
                      width: `calc(${largura}% - 4px)`,
                    }}
                  >
                    <span
                      className={`w-full text-[11px] font-bold leading-tight ${px >= 38 ? "line-clamp-2 shrink-0" : "truncate"} ${feitas === bloco.itens.length ? "line-through opacity-70" : ""}`}
                    >
                      {bloco.titulo}
                    </span>
                    {px >= 38 && bloco.tipo === "tarefas" && (
                      <span className="w-full truncate text-[10px] opacity-80">
                        {feitas} de {bloco.itens.length}{" "}
                        {bloco.itens.length === 1 ? "feita" : "feitas"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Tela estreita: um dia por vez, uma linha por bloco. */}
      <div className="space-y-2 lg:hidden">
        {semana.map((dia, indice) => (
          <details
            key={dia.data}
            open={
              dia.data === hoje ||
              (indice === 0 && !semana.some((outro) => outro.data === hoje))
            }
            className="rounded-[12px] border border-[rgba(20,20,24,0.09)] bg-white"
          >
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 text-[12px] font-bold">
              <span>
                {dia.nome} {dia.dia.getDate()}
              </span>
              {dia.blocos.length ? (
                total(dia.minutos)
              ) : (
                <span className="text-[11px] font-normal text-[#55555C]">Livre</span>
              )}
            </summary>
            <ol className="space-y-1 px-2 pb-2">
              {dia.blocos.map((bloco) => (
                <li key={bloco.chave}>
                  <button
                    type="button"
                    onClick={() => setSelecionado(bloco.chave)}
                    className={`flex min-h-11 w-full items-center gap-2.5 rounded-[8px] border px-2.5 text-left ${cores(bloco, false)}`}
                  >
                    <span className="semana-mono w-10 shrink-0 text-[10px]">
                      {horaCurta(bloco.inicio)}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12px] font-bold">
                      {bloco.titulo}
                    </span>
                    {bloco.tipo === "tarefas" && (
                      <span className="shrink-0 text-[10px]">
                        {bloco.itens.filter((i) => i.concluido).length} de{" "}
                        {bloco.itens.length}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ol>
          </details>
        ))}
      </div>

      <PainelBloco
        bloco={escolhido}
        onFechar={() => setSelecionado(null)}
        onConcluirItem={concluir}
      />
    </>
  );
}

/**
 * Semana passada: anel grande com o percentual no centro, blocos executados
 * de planejados e a lista curta do que ficou para trás. Só conta bloco de
 * tarefa escolhida no planejamento daquela semana; sem planejamento, diz
 * isso em vez de inventar número.
 */
export function RevisarSemanaPassada({ weekStart }: { weekStart: Date }) {
  const inicio = isoLocal(
    new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() - 7),
  );
  const fim = isoLocal(
    new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() - 1),
  );
  const { blocos, isLoading } = useAgendaPeriodo(inicio, fim);
  const { data: motivos, isLoading: carregandoMotivos } = useMotivosBloco(inicio, fim);
  const planejamento = usePlanejamentoSemanal(inicio);
  const resumo = useMemo(
    () =>
      resumoPlanejadosSemana(
        blocos,
        motivos ?? new Map(),
        new Date(),
        planejamento.data?.acoesIds,
      ),
    [blocos, motivos, planejamento.data],
  );

  if (isLoading || carregandoMotivos || planejamento.isLoading) {
    return (
      <div className="flex items-center gap-2 text-[12px] text-[#66666D]">
        <Loader2 className="h-4 w-4 animate-spin" />
        Carregando a semana anterior…
      </div>
    );
  }

  if (!resumo.temPlanejamento || resumo.planejados === 0) {
    return (
      <div>
        <h3 className="semana-title text-[16px] leading-tight">Semana passada</h3>
        <p className="mt-2 text-[12px] leading-relaxed text-[#66666D]">
          Sem blocos planejados registrados na semana passada. Quando você
          planejar a semana e agendar as ações escolhidas, a execução aparece
          aqui com percentual e o que ficou para trás.
        </p>
      </div>
    );
  }

  const pct = resumo.percentual ?? 0;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <div
          aria-label={`${pct}% dos blocos planejados executados na semana passada`}
          className="grid h-[168px] w-[168px] shrink-0 place-items-center rounded-full shadow-[0_0_48px_rgba(122,92,77,0.2)]"
          style={{
            background: `conic-gradient(#8B6B5B ${Math.round(pct * 3.6)}deg, rgba(20,20,24,0.09) 0deg)`,
          }}
        >
          <div className="flex h-[146px] w-[146px] flex-col items-center justify-center rounded-full bg-white">
            <div className="semana-title text-[24px] leading-none">{pct}%</div>
            <div className="semana-mono mt-1 text-[10px] uppercase tracking-[0.14em] text-[#66666D]">
              concluído
            </div>
          </div>
        </div>
        <div className="min-w-[220px] flex-1">
          <h3 className="semana-title text-[16px] leading-tight">Semana passada</h3>
          <p className="mt-2 text-[12px] text-[#66666D]">
            <span className="semana-mono text-[13px] font-bold text-[#1C1C1E]">
              {resumo.executados} de {resumo.planejados}
            </span>{" "}
            blocos planejados executados
            {resumo.naoExecutados > 0 &&
              ` · ${resumo.naoExecutados} ${resumo.naoExecutados === 1 ? "ficou" : "ficaram"} para trás`}
            .
          </p>
          {resumo.porMotivo.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {resumo.porMotivo.map((m) => (
                <li
                  key={m.motivo}
                  className="flex items-baseline justify-between gap-3 text-[12px]"
                >
                  <span>{m.label}</span>
                  <span className="semana-mono font-bold text-[#76574A]">{m.total}</span>
                </li>
              ))}
            </ul>
          )}
          {resumo.ajuste && (
            <p className="mt-3 rounded-[12px] bg-[#F7F7F8] px-3 py-2 text-[12px] leading-relaxed">
              <span className="font-semibold">Um ajuste: </span>
              {resumo.ajuste}
            </p>
          )}
        </div>
      </div>

      {resumo.ficaramParaTras.length > 0 && (
        <div className="mt-4 border-t border-[rgba(20,20,24,0.08)] pt-4">
          <div className="semana-mono text-[10px] uppercase tracking-[0.14em] text-[#66666D]">
            O que ficou para trás
          </div>
          <ul className="mt-3 space-y-2">
            {resumo.ficaramParaTras.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[12px] border border-[rgba(20,20,24,0.08)] px-3 py-2.5"
              >
                <span className="semana-mono shrink-0 text-[11px] text-[#76574A]">
                  {item.data.slice(8, 10)}/{item.data.slice(5, 7)}
                  {item.inicio ? ` · ${item.inicio}` : ""}
                </span>
                <span className="min-w-0 flex-1 text-[12px] font-semibold leading-snug">
                  {item.titulo}
                </span>
                {item.motivoLabel && (
                  <span className="rounded-full bg-[#F3E9E1] px-2.5 py-1 text-[10px] font-semibold text-[#76574A]">
                    {item.motivoLabel}
                  </span>
                )}
              </li>
            ))}
          </ul>
          {resumo.restantesParaTras > 0 && (
            <p className="mt-2 text-[11px] text-[#66666D]">
              E mais {resumo.restantesParaTras}{" "}
              {resumo.restantesParaTras === 1 ? "bloco" : "blocos"} para trás,
              fora desta lista curta.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Progresso por meta: nome, área, barra fina, percentual grande e resultado
 * sobre o alvo. Meta sem alvo numérico mostra sem percentual, sem inventar.
 */
export function ProgressoPorMeta() {
  const { data: metas = [], isLoading } = useMetas();

  if (isLoading) {
    return <p className="text-[12px] text-[#66666D]">Carregando as metas…</p>;
  }
  if (metas.length === 0) {
    return (
      <p className="text-[12px] text-[#66666D]">
        Nenhuma meta aberta ainda. Crie uma meta para ver o progresso aqui.
      </p>
    );
  }

  return (
    <ul className="space-y-1.5">
      {metas.map((meta) => {
        const pct = percentualAtingido(meta.valor_atual, meta.valor_alvo, meta.is_inverse);
        return (
          <li
            key={meta.id}
            className="semana-card-soft flex flex-wrap items-center gap-3 px-3.5 py-2.5"
          >
            <span
              aria-hidden="true"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] [&>svg]:h-4 [&>svg]:w-4 bg-[rgba(122,92,77,0.13)] text-[#76574A]"
            >
              <Target className="h-[22px] w-[22px]" strokeWidth={1.7} />
            </span>
            <span className="min-w-0 flex-1">
              <Link
                to={`/metas/${meta.id}/analise`}
                className="block text-[13px] font-bold leading-snug hover:text-[#76574A]"
              >
                {meta.nome}
              </Link>
              <span className="mt-1 block text-[12px] text-[#4A4A50]">
                {meta.area} · {formatProgresso(meta)}
              </span>
              <span
                className="mt-1.5 block h-1.5 overflow-hidden rounded-[8px] bg-[rgba(20,20,24,0.08)]"
                role="progressbar"
                aria-valuenow={pct ?? undefined}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Progresso de ${meta.nome}`}
              >
                <span
                  className="block h-full rounded-[8px] bg-[linear-gradient(135deg,#8B6B5B,#6D5043)]"
                  style={{ width: `${pct ?? 0}%` }}
                />
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="semana-title block text-[19px] leading-none">
                {pct === null ? "sem %" : `${pct}%`}
              </span>
              <span className="semana-mono mt-1 block text-[10px] uppercase tracking-[0.12em] text-[#66666D]">
                do alvo
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function SeloPrioridadeMaxima() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[rgba(139,107,91,0.45)] bg-[#F3E9E1] px-2.5 py-1 text-[10px] font-semibold text-[#76574A]">
      <Star className="h-3 w-3" strokeWidth={1.7} />
      Prioridade máxima
    </span>
  );
}

