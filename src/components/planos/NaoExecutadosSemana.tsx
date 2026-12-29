import { useMemo } from "react";
import { Loader2 } from "lucide-react";
import { useAgendaPeriodo } from "@/hooks/useAgendaDoDia";
import { useMotivosBloco } from "@/hooks/useMotivosBloco";
import { usePlanejamentoSemanal } from "@/hooks/usePlanejamentoSemanal";
import { isoLocal } from "@/lib/hoje";
import { resumoPlanejadosSemana } from "@/lib/motivos";

/**
 * Execução dos blocos planejados na semana anterior.
 * Só conta bloco de tarefa escolhida no planejamento daquela semana.
 * Rotina recorrente e compromisso fixo fora do planejamento não viram falta.
 */
export function NaoExecutadosSemana({ weekStart }: { weekStart: Date }) {
  const inicio = isoLocal(new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() - 7));
  const fim = isoLocal(new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() - 1));
  const { blocos, isLoading } = useAgendaPeriodo(inicio, fim);
  const { data: motivos, isLoading: carregandoMotivos } = useMotivosBloco(inicio, fim);
  const planejamento = usePlanejamentoSemanal(inicio);
  const resumo = useMemo(
    () => resumoPlanejadosSemana(blocos, motivos ?? new Map(), new Date(), planejamento.data?.acoesIds),
    [blocos, motivos, planejamento.data],
  );

  if (isLoading || carregandoMotivos || planejamento.isLoading) {
    return <div className="flex items-center gap-2 text-[12px] text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Carregando a semana anterior…</div>;
  }
  if (!resumo.temPlanejamento || resumo.planejados === 0) {
    return (
      <p className="text-[12px] text-muted-foreground">
        Sem blocos planejados registrados na semana passada. Quando você planejar a semana e agendar as ações escolhidas, a execução aparece aqui.
      </p>
    );
  }
  const max = Math.max(...resumo.porMotivo.map((m) => m.total), 1);
  return (
    <div>
      <div className="font-display text-[20px] font-semibold">
        {resumo.executados} de {resumo.planejados}
        {resumo.percentual !== null && <span className="ml-2 text-[15px] text-muted-foreground">{resumo.percentual}%</span>}
      </div>
      <p className="text-[11px] text-muted-foreground">
        blocos planejados executados na semana passada
        {resumo.naoExecutados > 0 && ` · ${resumo.naoExecutados} ${resumo.naoExecutados === 1 ? "ficou" : "ficaram"} para trás`}
      </p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className="h-full rounded-full bg-[var(--brand-accent)]" style={{ width: `${resumo.percentual ?? 0}%` }} />
      </div>
      {resumo.porMotivo.length > 0 && (
        <ul className="mt-4 space-y-2">
          {resumo.porMotivo.map((m) => (
            <li key={m.motivo} className="grid grid-cols-[150px_1fr_32px] items-center gap-3 text-[12px]">
              <span className="font-medium">{m.label}</span>
              <span className="h-2 overflow-hidden rounded-full bg-muted">
                <span className="block h-full rounded-full bg-[var(--brand-accent)]" style={{ width: `${(m.total / max) * 100}%` }} />
              </span>
              <span className="text-right font-bold tabular-nums">{m.total}</span>
            </li>
          ))}
        </ul>
      )}
      {resumo.ajuste && (
        <p className="mt-4 rounded-lg bg-muted/60 px-3 py-2 text-[12px]">
          <span className="font-semibold">Um ajuste: </span>{resumo.ajuste}
        </p>
      )}
    </div>
  );
}
