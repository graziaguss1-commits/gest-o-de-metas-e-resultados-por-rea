export type PlanoComTarefas = {
  meta_id?: string | null;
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
