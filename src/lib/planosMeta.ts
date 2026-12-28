export type PlanoComTarefas = {
  meta_id?: string | null;
  meta?: { arquivada_em?: string | null } | null;
  tarefas: { concluida?: boolean | null }[];
};

/** Só os planos vinculados à meta pedida. Sem meta, devolve todos. */
export function filtrarPlanosDaMeta<T extends PlanoComTarefas>(
  planos: T[],
  metaId: string | null | undefined,
): T[] {
  if (!metaId) return planos;
  return planos.filter((plano) => plano.meta_id === metaId);
}

/** Tarefas concluídas e total, para leitura rápida no card e na lista. */
export function contagemTarefas(planos: PlanoComTarefas[]): {
  concluidas: number;
  total: number;
} {
  let concluidas = 0;
  let total = 0;
  for (const plano of planos) {
    for (const tarefa of plano.tarefas) {
      total += 1;
      if (tarefa.concluida) concluidas += 1;
    }
  }
  return { concluidas, total };
}

/**
 * Lista geral não mostra plano de meta finalizada ou arquivada.
 * Com filtro explícito pela meta, mostra mesmo arquivada, para ela poder
 * consultar depois as tarefas que ficaram guardadas.
 */
export function planosVisiveis<T extends PlanoComTarefas>(
  planos: T[],
  metaId: string | null | undefined,
): T[] {
  if (metaId) return filtrarPlanosDaMeta(planos, metaId);
  return planos.filter((plano) => !plano.meta?.arquivada_em);
}

/** Rótulo do botão de um toque que registra uma execução hoje. */
export function rotuloMarcarRealizado(quantidadePlanejada: number | null | undefined): string {
  return Number(quantidadePlanejada ?? 1) > 1
    ? "Marcar +1 realizado"
    : "Marcar realizado";
}
