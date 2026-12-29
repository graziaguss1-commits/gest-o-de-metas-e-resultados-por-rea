import { configuracaoRecorrenciaCompleta } from "@/lib/agenda";

type Base = {
  id: string;
  descricao: string;
  prazo?: string | null;
  impacto: number;
  esforco: number;
  priorityScore: number;
};

export type ItemParaAgendar = Base &
  (
    | {
        origem: "plano";
        frequencia?: string | null;
        duracao_minutos?: number | null;
        horario_preferencial?: string | null;
        dias_semana?: number[] | null;
        recorrencia_mensal?: string | null;
        semana_do_mes?: number | null;
        dia_semana_mensal?: number | null;
      }
    | {
        origem: "avulsa";
        data_agendada?: string | null;
        hora_inicio?: string | null;
      }
  );

/**
 * O que ainda não tem dia e hora reservados de hoje em diante.
 *
 * Rotina com dias e horário definidos entra sozinha na agenda, então nunca
 * falta agendar. Horário que já passou sem a tarefa ser feita não conta:
 * ela precisa de um novo.
 */
export function faltaAgendar<T extends ItemParaAgendar>(
  itens: T[],
  tarefasComHorario: ReadonlySet<string>,
  hoje: string,
): T[] {
  return itens
    .filter((item) => {
      if (item.origem === "avulsa") {
        return !(item.data_agendada && item.hora_inicio && item.data_agendada >= hoje);
      }
      if (tarefasComHorario.has(item.id)) return false;
      const rotina = ["diaria", "semanal", "mensal"].includes(item.frequencia ?? "");
      return !(
        rotina &&
        configuracaoRecorrenciaCompleta(
          item.frequencia,
          item.duracao_minutos,
          item.horario_preferencial,
          item.dias_semana,
          item as never,
        )
      );
    })
    .sort(
      (a, b) =>
        (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999") ||
        b.priorityScore - a.priorityScore ||
        a.descricao.localeCompare(b.descricao),
    );
}
