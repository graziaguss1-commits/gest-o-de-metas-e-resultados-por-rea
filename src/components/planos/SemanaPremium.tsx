import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Star, Target } from "lucide-react";
import { useAgendaPeriodo } from "@/hooks/useAgendaDoDia";
import { useMetas } from "@/hooks/useMetas";
import { useMotivosBloco } from "@/hooks/useMotivosBloco";
import { usePlanejamentoSemanal } from "@/hooks/usePlanejamentoSemanal";
import { formatTotalHoras, horarioEmMinutos } from "@/lib/agenda";
import { ordenarFila } from "@/lib/filaBloco";
import {
  PainelBloco,
  type BlocoSelecionado,
  type ItemPainelBloco,
} from "@/components/calendar/PainelBloco";
import { ordenarFilaSemana } from "@/lib/fase2";
import { isoLocal } from "@/lib/hoje";
import { formatProgresso, percentualAtingido } from "@/lib/metas";
import { resumoPlanejadosSemana } from "@/lib/motivos";

const MARROM = "#76574A";
const MARROM_FORTE = "#7A5C4D";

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
  origem?: "plano" | "avulsa" | "compromisso" | "google";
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

type GrupoGradeSemana = {
  chave: string;
  data: string;
  inicio: string;
  fim: string;
  titulo: string;
  aviso: string | null;
  itens: BlocoGradeSemana[];
};

const comoHora = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;

/**
 * Grade da semana: um dia por coluna, bloco por cima no seu dia e horário,
 * empilhado na ordem do relógio para nunca cobrir o vizinho. Tarefas na
 * mesma âncora viram um bloco só, com nome e contagem. Clicar abre o
 * detalhe no painel lateral, sem sair da tela. Dia sem bloco aparece
 * Livre tracejado. No celular os dias empilham, sem rolagem lateral.
 */
export function GradeSemana({
  dias,
  blocos,
  onConcluirItem,
}: {
  dias: Date[];
  blocos: BlocoGradeSemana[];
  onConcluirItem?: (item: BlocoGradeSemana) => void;
}) {
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const gruposPorDia = useMemo(() => {
    const mapa = new Map<string, GrupoGradeSemana[]>();
    const porAncora = new Map<string, BlocoGradeSemana[]>();
    blocos.forEach((bloco) => {
      if (bloco.tipo === "acao") {
        const chave = `${bloco.data}@${bloco.inicio}`;
        const lista = porAncora.get(chave) ?? [];
        lista.push(bloco);
        porAncora.set(chave, lista);
      } else {
        const lista = mapa.get(bloco.data) ?? [];
        lista.push({
          chave: `${bloco.origem ?? bloco.tipo}:${bloco.id}`,
          data: bloco.data,
          inicio: bloco.inicio,
          fim: bloco.fim,
          titulo: bloco.titulo,
          aviso: null,
          itens: [bloco],
        });
        mapa.set(bloco.data, lista);
      }
    });
    porAncora.forEach((lista) => {
      const itens = ordenarFila(lista);
      const primeiro = itens[0];
      const soma = itens.reduce(
        (total, item) =>
          total +
          (item.duracaoMinutos ??
            Math.max(1, horarioEmMinutos(item.fim) - horarioEmMinutos(item.inicio))),
        0,
      );
      const fim =
        itens.length > 1
          ? comoHora(horarioEmMinutos(primeiro.inicio) + soma)
          : primeiro.fim;
      const planos = [...new Set(itens.map((item) => item.plano).filter(Boolean))];
      const titulo =
        itens.length === 1
          ? primeiro.titulo
          : planos.length === 1
            ? (planos[0] as string)
            : `Bloco das ${Number(primeiro.inicio.split(":")[0])}h`;
      const aviso =
        itens.length > 1 && soma > 60
          ? `São ${itens.length} tarefas somando ${formatTotalHoras(soma)} neste bloco.`
          : null;
      const grupos = mapa.get(primeiro.data) ?? [];
      grupos.push({
        chave: `fila:${primeiro.data}@${primeiro.inicio}`,
        data: primeiro.data,
        inicio: primeiro.inicio,
        fim,
        titulo,
        aviso,
        itens,
      });
      mapa.set(primeiro.data, grupos);
    });
    mapa.forEach((lista) =>
      lista.sort(
        (a, b) =>
          a.inicio.localeCompare(b.inicio) || a.titulo.localeCompare(b.titulo),
      ),
    );
    return mapa;
  }, [blocos]);

  const grupoSelecionado = useMemo(() => {
    for (const grupos of gruposPorDia.values()) {
      const achado = grupos.find((grupo) => grupo.chave === selecionado);
      if (achado) return achado;
    }
    return null;
  }, [gruposPorDia, selecionado]);

  const painel: BlocoSelecionado | null = grupoSelecionado
    ? {
        chave: grupoSelecionado.chave,
        data: grupoSelecionado.data,
        inicio: grupoSelecionado.inicio,
        fim: grupoSelecionado.fim,
        titulo: grupoSelecionado.titulo,
        aviso: grupoSelecionado.aviso,
        itens: grupoSelecionado.itens.map((item) => ({
          id: item.id,
          titulo: item.titulo,
          concluido: Boolean(item.concluido),
          podeConcluir: Boolean(item.podeConcluir),
        })),
      }
    : null;

  const concluir = (item: ItemPainelBloco) => {
    const original = grupoSelecionado?.itens.find((i) => i.id === item.id);
    if (original) onConcluirItem?.(original);
  };

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-7">
        {dias.map((dia, indice) => {
          const iso = isoLocal(dia);
          const doDia = gruposPorDia.get(iso) ?? [];
          return (
            <div key={iso} className="min-w-0">
              <div className="mb-2 flex items-baseline gap-2 xl:flex-col xl:gap-0">
                <span className="text-[12px] font-bold">{NOMES_DIAS[indice]}</span>
                <span className="semana-mono text-[11px] text-[#66666D]">
                  {String(dia.getDate()).padStart(2, "0")}/
                  {String(dia.getMonth() + 1).padStart(2, "0")}
                </span>
              </div>
              {doDia.length === 0 ? (
                <div className="semana-mono rounded-[12px] border border-dashed border-[rgba(20,20,24,0.18)] px-3 py-4 text-center text-[11px] text-[#66666D]">
                  Livre
                </div>
              ) : (
                <ol className="space-y-1.5">
                  {doDia.map((grupo) => {
                    const ativo = grupo.chave === selecionado;
                    const feitas = grupo.itens.filter(
                      (item) => item.concluido,
                    ).length;
                    return (
                      <li key={grupo.chave}>
                        <button
                          type="button"
                          aria-pressed={ativo}
                          onClick={() =>
                            setSelecionado(ativo ? null : grupo.chave)
                          }
                          className={`w-full rounded-[10px] border px-2 py-1.5 text-left transition ${
                            ativo
                              ? "border-transparent bg-[#7A5C4D] text-white shadow-[0_8px_20px_rgba(20,20,30,0.25)]"
                              : "semana-card-soft hover:border-[rgba(122,92,77,0.55)]"
                          }`}
                        >
                          <span
                            className={`semana-mono block text-[10px] ${
                              ativo ? "text-[#F7ECE5]" : "text-[#76574A]"
                            }`}
                          >
                            {grupo.inicio} às {grupo.fim}
                          </span>
                          <span
                            title={grupo.titulo}
                            className="mt-0.5 flex items-start gap-1.5 text-[11px] font-semibold leading-snug"
                          >
                            <span
                              aria-hidden="true"
                              className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{
                                background: ativo
                                  ? "#F7ECE5"
                                  : grupo.itens[0].tipo === "compromisso"
                                    ? MARROM_FORTE
                                    : MARROM,
                              }}
                            />
                            <span className="line-clamp-3 min-w-0 [overflow-wrap:anywhere]">{grupo.titulo}</span>
                          </span>
                          <span
                            className={`mt-0.5 block text-[10px] ${
                              ativo ? "text-[#F7ECE5]" : "text-[#66666D]"
                            }`}
                          >
                            {feitas} de {grupo.itens.length}{" "}
                            {grupo.itens.length === 1 ? "feita" : "feitas"}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          );
        })}
      </div>
      <PainelBloco
        bloco={painel}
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

