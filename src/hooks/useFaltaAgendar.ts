import { useMemo } from "react";
import { useTarefasComHorario } from "@/hooks/useAgendamentos";
import { faltaAgendar, type ItemParaAgendar } from "@/lib/faltaAgendar";
import { isoLocal } from "@/lib/hoje";

/**
 * O que ainda não tem dia e hora, para a Semana e o Calendário mostrarem a
 * mesma lista. `undefined` enquanto a agenda carrega: lista vazia diria
 * "está tudo agendado" antes da hora.
 */
export function useFaltaAgendar<T extends ItemParaAgendar>(itens: T[]): T[] | undefined {
  const hoje = isoLocal(new Date());
  // Primeiro sem olhar a agenda: rotina completa já sai aqui, e a consulta
  // fica só com as poucas que podem mesmo estar sem horário.
  const candidatas = useMemo(
    () => faltaAgendar(itens, new Set(), hoje),
    [itens, hoje],
  );
  const { data: comHorario } = useTarefasComHorario(
    candidatas.filter((t) => t.origem === "plano").map((t) => t.id),
    hoje,
  );
  return useMemo(
    () => (comHorario ? faltaAgendar(candidatas, comHorario, hoje) : undefined),
    [candidatas, comHorario, hoje],
  );
}
