import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useArquivarMeta } from "@/hooks/useMetas";
import { Archive, CheckCircle2, ChevronDown, History, ListChecks, Plus, Sparkles, Calendar, Pencil } from "lucide-react";
import { usePlanos } from "@/hooks/usePlanos";
import { contagemTarefas, filtrarPlanosDaMeta } from "@/lib/planosMeta";
import {
  acaoSemanalDaMeta,
  desvioPercentual,
  ehHabito,
  formatDateISOToBR,
  formatProgresso,
  getMetricType,
  prazoEmPalavras,
  progressoEsperado,
  progressoReal,
  proximoPassoDaMeta,
  ritmoEmPalavras,
  type MetaWithResponsavel,
  type Status,
} from "@/lib/metas";
import { AderenciaSemanal } from "./AderenciaSemanal";
import { Button } from "@/components/ui/button";
import { StatusChip } from "./StatusChip";
import { ProgressBar } from "./ProgressBar";
import { ExecucaoConsolidada } from "./ExecucaoConsolidada";
import { cn } from "@/lib/utils";

type Props = {
  meta: MetaWithResponsavel;
  defaultOpen?: boolean;
  onLancarResultado: (meta: MetaWithResponsavel) => void;
  onVerHistorico: (meta: MetaWithResponsavel) => void;
  onEditar?: (meta: MetaWithResponsavel) => void;
  onFinalizar?: (meta: MetaWithResponsavel) => void;
};

function initials(name?: string | null) {
  if (!name) return "•";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function MetaCard({ meta, defaultOpen, onLancarResultado, onVerHistorico, onEditar, onFinalizar }: Props) {
  const arquivar = useArquivarMeta();
  // Mesma consulta compartilhada dos outros cards, sem pedido por meta.
  const { data: planos } = usePlanos();
  const tarefas = contagemTarefas(filtrarPlanosDaMeta(planos ?? [], meta.id));
  const [open, setOpen] = useState(!!defaultOpen);
  const status = meta.status as Status;
  const projetoPorEtapas = getMetricType(meta) === "projeto";
  const real = progressoReal(meta.valor_atual, meta.valor_alvo, meta.is_inverse);
  const esperado = progressoEsperado(meta.data_inicio, meta.data_fim);
  const responsaveis = meta.responsaveis?.length
    ? meta.responsaveis
    : meta.responsavel_id
      ? [{
          id: meta.responsavel_id,
          full_name: meta.responsavel_nome ?? "Responsável",
          avatar_url: meta.responsavel_avatar ?? null,
        }]
      : [];

  return (
    <div className="metasia-card overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full text-left p-4 flex items-start gap-4 hover:bg-muted/40 transition-colors"
      >
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-base truncate">{meta.nome}</h3>
            <span
              className="text-[10px] font-medium px-2 py-0.5 rounded-full uppercase tracking-wide"
              style={{ backgroundColor: "var(--color-blue-soft)", color: "var(--color-blue)" }}
            >
              {meta.area}
            </span>
            <StatusChip status={status} size="sm" />
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="flex -space-x-1">
                {responsaveis.slice(0, 3).map((responsavel) => (
                  <span
                    key={responsavel.id}
                    title={responsavel.full_name}
                    className="flex h-5 w-5 items-center justify-center rounded-full border border-card text-[8px] font-bold text-white"
                    style={{ backgroundColor: "var(--color-blue)" }}
                  >
                    {initials(responsavel.full_name)}
                  </span>
                ))}
              </span>
              <span className="truncate">
                {responsaveis.length
                  ? responsaveis.map((responsavel) => responsavel.full_name).join(", ")
                  : "Sem responsável"}
              </span>
            </span>
            <span className="capitalize">• {meta.periodicidade}</span>
            <span className="flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              {formatDateISOToBR(meta.data_inicio)} → {formatDateISOToBR(meta.data_fim)}
            </span>
          </div>
        </div>
        <ChevronDown
          className={cn(
            "h-5 w-5 text-muted-foreground transition-transform shrink-0 mt-1",
            open && "rotate-180",
          )}
        />
      </button>

      {/* Leitura simples, sempre visível: resultado, ação sob controle,
          ritmo e próximo passo. O detalhe continua no card aberto. */}
      <div className="grid gap-3 border-t px-4 py-3 sm:grid-cols-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Resultado</div>
          <div className="mt-0.5 text-sm font-semibold">{formatProgresso(meta)}</div>
          <div className="text-[11px] text-muted-foreground">{prazoEmPalavras(meta.data_fim)}</div>
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Ação semanal sob seu controle</div>
          <div className="mt-0.5 text-sm">{acaoSemanalDaMeta(meta.descricao) ?? "Ação semanal a definir"}</div>
        </div>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Ritmo</div>
          <div className="mt-0.5 text-sm font-semibold capitalize">{ritmoEmPalavras(desvioPercentual(meta), { progresso: real, esperado })}</div>
          <div className="text-[11px] text-muted-foreground">Próximo passo de 2 minutos: {proximoPassoDaMeta(meta)}</div>
        </div>
      </div>

      <div className="border-t px-4 py-2.5">
        <Button size="sm" variant="outline" asChild>
          <Link to={`/planos?meta=${meta.id}`}>
            <ListChecks className="h-4 w-4 mr-1.5" />
            Ver tarefas ({tarefas.concluidas} de {tarefas.total} concluídas)
          </Link>
        </Button>
      </div>

      {open && (
        <div className="px-4 pb-4 pt-0 space-y-4 border-t bg-muted/20">
          <div className="grid md:grid-cols-2 gap-4 pt-4">
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-muted-foreground">Progresso</span>
                <span className="text-xs font-medium">
                  {Math.round(real * 100)}% real · {Math.round(esperado * 100)}% esperado
                </span>
              </div>
              <ProgressBar value={real} status={status} height={10} />
              <div className="flex items-baseline justify-between text-sm gap-2">
                <span className="font-bold text-lg">
                  {formatProgresso(meta)} · {Math.round(real * 100)}%
                </span>
                {meta.is_inverse && (
                  <span className="text-[10px] italic text-muted-foreground">
                    (menor é melhor)
                  </span>
                )}
              </div>

            </div>

            {/* Hábito não tem trajetória para encher até o fim: tem semana
                cumprida ou não. A linha subindo só servia para mostrar o
                quanto falta até dezembro, que não é a pergunta. */}
            {ehHabito(meta) ? (
              <AderenciaSemanal meta={meta} compacto />
            ) : (
              <BurnUpMini meta={meta} />
            )}
          </div>

          <ExecucaoConsolidada meta={meta} />

          {meta.descricao && (
            <p className="text-sm text-muted-foreground">{meta.descricao}</p>
          )}

          {projetoPorEtapas && (
            <p className="rounded-lg bg-[var(--brand-accent-soft)] px-3 py-2 text-xs text-muted-foreground">
              O total e o progresso são atualizados pelos planos vinculados. Cada plano representa
              uma etapa; ela é concluída quando todas as suas ações forem concluídas.
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            {projetoPorEtapas ? (
              <Button size="sm" asChild style={{ backgroundColor: "var(--color-blue)", color: "white" }}>
                <Link to={`/planos?meta=${meta.id}`}>
                  <Plus className="h-4 w-4 mr-1.5" />
                  Adicionar etapa pelo plano
                </Link>
              </Button>
            ) : (
              <>
                <Button
                  size="sm"
                  onClick={() => onLancarResultado(meta)}
                  style={{ backgroundColor: "var(--color-blue)", color: "white" }}
                  className="hover:opacity-90"
                >
                  <Plus className="h-4 w-4 mr-1.5" />
                  Atualizar resultado
                </Button>
                <Button size="sm" variant="outline" onClick={() => onVerHistorico(meta)}>
                  <History className="h-4 w-4 mr-1.5" />
                  Histórico de medições
                </Button>
              </>
            )}
            {onEditar && (
              <Button size="sm" variant="outline" onClick={() => onEditar(meta)}>
                <Pencil className="h-4 w-4 mr-1.5" />
                Editar meta
              </Button>
            )}
            {onFinalizar && (
              <Button size="sm" variant="outline" onClick={() => onFinalizar(meta)}>
                <CheckCircle2 className="h-4 w-4 mr-1.5" />
                Finalizar e ver resultado
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={arquivar.isPending}
              onClick={() =>
                arquivar.mutate(
                  { id: meta.id, arquivar: true },
                  {
                    onSuccess: () =>
                      toast.success("Meta arquivada. Os planos dela saíram do painel junto."),
                    onError: (e) =>
                      toast.error(e instanceof Error ? e.message : "Não foi possível arquivar."),
                  },
                )
              }
            >
              <Archive className="h-4 w-4 mr-1.5" />
              Arquivar
            </Button>
            <Button size="sm" variant="outline" asChild>
              <Link to={`/metas/${meta.id}/analise`}>
                <Sparkles className="h-4 w-4 mr-1.5" />
                Análise IA
              </Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Mini SVG burn-up: linha real (sólida) vs esperada (tracejada). */
function BurnUpMini({ meta }: { meta: MetaWithResponsavel }) {
  const status = meta.status as Status;
  const real = progressoReal(meta.valor_atual, meta.valor_alvo, meta.is_inverse);
  const esperado = progressoEsperado(meta.data_inicio, meta.data_fim);

  const W = 200;
  const H = 72;
  const PAD = 4;

  const x = (t: number) => PAD + t * (W - PAD * 2);
  const y = (v: number) => H - PAD - v * (H - PAD * 2);

  return (
    <div className="space-y-1.5">
      <div className="text-xs text-muted-foreground">Trajetória</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
        <line
          x1={x(0)}
          y1={y(0)}
          x2={x(1)}
          y2={y(1)}
          stroke="hsl(var(--muted-foreground))"
          strokeWidth="1"
          strokeDasharray="3 3"
          opacity="0.6"
        />
        <line
          x1={x(0)}
          y1={y(0)}
          x2={x(esperado)}
          y2={y(real)}
          stroke="var(--color-blue)"
          strokeWidth="2"
        />
        <circle cx={x(esperado)} cy={y(real)} r="3" fill="var(--color-blue)" />
        <circle cx={x(1)} cy={y(1)} r="2.5" fill="hsl(var(--muted-foreground))" />
      </svg>
      <div className="flex gap-3 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: "var(--color-blue)" }}
          />
          Real
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-3 h-px bg-muted-foreground/60 border-t border-dashed" />
          Esperado
        </span>
        <span className="ml-auto" style={{ color: "var(--color-blue)" }}>
          Ritmo: {ritmoEmPalavras(Math.round((real - esperado) * 100), { progresso: real, esperado })}
        </span>
        <span className="opacity-0">.{status}</span>
      </div>
    </div>
  );
}
