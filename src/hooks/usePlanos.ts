import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { MembroResumo, Plano, Tarefa } from "@/lib/metas";
import { execucaoPlano, type Execucao, type TarefaMensuravel } from "@/lib/execucao";
import { isoLocal } from "@/lib/hoje";
import {
  aderenciaAcumulada,
  aderenciaPorSemana,
  mediaUltimasSemanas,
} from "@/lib/resumoSemanal";
import { statusDaAderencia } from "@/lib/metas";

const PLANOS_KEY = ["planos"] as const;
const EXEC_KEY = ["execucoes"] as const;

export type PlanoWithMeta = Plano & {
  meta?: {
    id: string;
    nome: string;
    status: "verde" | "amarelo" | "vermelho";
    area: string;
    arquivada_em?: string | null;
    responsaveis: MembroResumo[];
  } | null;
  tarefas: Tarefa[];
};

async function metaIdDoPlano(planoId: string): Promise<string | null> {
  const { data } = await supabase
    .from("planos_acao")
    .select("meta_id")
    .eq("id", planoId)
    .maybeSingle();
  return data?.meta_id ?? null;
}

/**
 * Meta de hábito: alvo e atual saem da execução das ações, não da digitação.
 *
 * Antes, o tipo "hábito" pedia que ela digitasse o alvo e depois lançasse o
 * valor atual numa tela separada. O dado já existia — toda vez que ela marca
 * um bloco como feito nasce uma execução — e as metas ficavam em zero com
 * dezenas de execuções registradas.
 *
 * Alvo é quantos cumprimentos a meta pede do começo ao fim; atual é quantos
 * saíram até hoje. Mesma unidade dos dois lados, e a mesma contagem que o
 * resumo semanal usa, para a tela da semana e a da meta nunca discordarem.
 */
async function sincronizarHabitoDaMeta(
  metaId: string,
  meta: {
    data_inicio?: string | null;
    data_fim?: string | null;
    is_inverse?: boolean;
    status?: string;
    meta_aderencia?: number | null;
  },
) {
  const { data: planos } = await supabase.from("planos_acao").select("id").eq("meta_id", metaId);
  const ids = (planos ?? []).map((p) => p.id);
  if (!ids.length) return;

  const { data: tarefasBrutas } = await supabase
    .from("plano_tarefas")
    // data_fim entra aqui porque é onde a ROTINA guarda seu fim (prazo é da
    // ação única). Sem ele, a rotina era cobrada até o fim da meta.
    .select("id, descricao, concluida, frequencia, quantidade_planejada, dias_semana, data_inicio, prazo, data_fim")
    .in("plano_id", ids);
  const tarefas = (tarefasBrutas ?? []) as unknown as TarefaMensuravel[];
  if (!tarefas.length) return;

  const { data: execucoesBrutas } = await supabase
    .from("tarefa_execucoes")
    .select("id, tarefa_id, data_referencia, quantidade")
    .in("tarefa_id", tarefas.map((t) => t.id));
  const execucoes = (execucoesBrutas ?? []) as unknown as Execucao[];

  const hoje = isoLocal(new Date());

  // Aderência: do que foi pedido ATÉ HOJE, quanto saiu. Comparar com o total
  // do período inteiro tratava o hábito como pilha a encher até dezembro —
  // o número ficava baixo por meses e não respondia "estou cumprindo?".
  const acumulada = aderenciaAcumulada(tarefas, execucoes, meta, hoje);
  if (acumulada.exigidos <= 0) return;

  // O status olha as últimas 4 semanas, não o acumulado: começo ruim não
  // pode pintar de vermelho quem voltou a cumprir, e um começo bom não pode
  // esconder quem parou.
  const semanas = aderenciaPorSemana(tarefas, execucoes, meta, hoje);
  const status =
    statusDaAderencia(
      mediaUltimasSemanas(semanas, 4),
      (meta.meta_aderencia ?? 80) / 100,
    ) ?? meta.status;

  await supabase
    .from("metas")
    .update({
      valor_alvo: acumulada.exigidos,
      valor_atual: acumulada.cumpridos,
      status,
      // A unidade antiga ("vezes por semana") descrevia o alvo digitado. O
      // numero agora conta cumprimentos no periodo inteiro, entao manter o
      // rotulo velho faria a tela dizer "8 de 120 vezes por semana".
      unidade: "cumprimentos",
    })
    .eq("id", metaId);
}

/**
 * Em metas do tipo projeto, cada plano vinculado é uma etapa.
 * A etapa é concluída quando o plano possui ações e todas estão concluídas.
 */
async function sincronizarEtapasDaMeta(metaId: string | null | undefined) {
  if (!metaId) return;

  const { data: meta, error: metaError } = await supabase
    .from("metas")
    .select(
      "metric_type,unidade,valor_alvo,valor_atual,data_inicio,data_fim,is_inverse,status,arquivada_em,meta_aderencia",
    )
    .eq("id", metaId)
    .maybeSingle();
  if (metaError || !meta) return;
  // Meta finalizada ou arquivada é histórico fechado. Recalcular aqui
  // sobrescreveria o resultado final que ela viu ao finalizar.
  if (meta.arquivada_em) return;

  if (meta.metric_type === "habito") {
    await sincronizarHabitoDaMeta(metaId, meta);
    return;
  }

  const projeto = meta.metric_type === "projeto" || meta.unidade === "etapas";
  if (!projeto) return;

  const { data: planos, error: planosError } = await supabase
    .from("planos_acao")
    .select("id")
    .eq("meta_id", metaId);
  if (planosError) return;

  const ids = (planos ?? []).map((plano) => plano.id);
  let tarefas: Pick<Tarefa, "plano_id" | "concluida">[] = [];
  if (ids.length) {
    const { data, error } = await supabase
      .from("plano_tarefas")
      .select("plano_id,concluida")
      .in("plano_id", ids);
    if (error) return;
    tarefas = (data ?? []) as Pick<Tarefa, "plano_id" | "concluida">[];
  }

  const concluidas = ids.filter((planoId) => {
    const tarefasDoPlano = tarefas.filter(
      (tarefa) => tarefa.plano_id === planoId,
    );
    return (
      tarefasDoPlano.length > 0 &&
      tarefasDoPlano.every((tarefa) => tarefa.concluida)
    );
  }).length;
  const total = ids.length;

  const statusAnterior = meta.status as "verde" | "amarelo" | "vermelho";
  let statusCalculado: "verde" | "amarelo" | "vermelho" =
    total === 0 ? "amarelo" : statusAnterior;

  if (total > 0) {
    const { data } = await supabase.rpc("calcular_status_meta", {
      p_valor_atual: concluidas,
      p_valor_alvo: total,
      p_data_inicio: meta.data_inicio,
      p_data_fim: meta.data_fim,
      p_is_inverse: false,
    });
    statusCalculado =
      (data as "verde" | "amarelo" | "vermelho" | null) ?? statusAnterior;
  }

  if (
    Number(meta.valor_alvo) === total &&
    Number(meta.valor_atual) === concluidas &&
    meta.is_inverse === false &&
    meta.status === statusCalculado
  ) {
    return;
  }

  await supabase
    .from("metas")
    .update({
      valor_alvo: total,
      valor_atual: concluidas,
      is_inverse: false,
      status: statusCalculado,
    })
    .eq("id", metaId);
}

export function usePlanos(opcoes?: { incluirArquivadas?: boolean }) {
  const incluirArquivadas = opcoes?.incluirArquivadas ?? false;
  return useQuery({
    queryKey: [...PLANOS_KEY, incluirArquivadas ? "com-arquivadas" : "ativas"],
    queryFn: async (): Promise<PlanoWithMeta[]> => {
      const [
        { data: planos, error: pErr },
        { data: tarefas, error: tErr },
        { data: metas },
        { data: vinculos, error: vinculosError },
        { data: diretorio, error: diretorioError },
      ] = await Promise.all([
        supabase
          .from("planos_acao")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("plano_tarefas")
          .select("*")
          .order("ordem", { ascending: true }),
        supabase
          .from("metas")
          .select("id, nome, status, area, metric_type, unidade, data_inicio, data_fim, arquivada_em"),
        supabase.from("meta_responsaveis").select("meta_id, user_id"),
        supabase.rpc("get_team_directory"),
      ]);
      if (pErr) throw pErr;
      if (tErr) throw tErr;
      if (vinculosError) throw vinculosError;
      if (diretorioError) throw diretorioError;

      const membroPorId = new Map(
        ((diretorio ?? []) as MembroResumo[]).map((membro) => [
          membro.id,
          membro,
        ]),
      );
      const responsaveisPorMeta = new Map<string, MembroResumo[]>();
      (vinculos ?? []).forEach((vinculo) => {
        const membro = membroPorId.get(vinculo.user_id);
        if (!membro) return;
        const atuais = responsaveisPorMeta.get(vinculo.meta_id) ?? [];
        atuais.push(membro);
        responsaveisPorMeta.set(vinculo.meta_id, atuais);
      });
      const metaById = new Map(
        (metas ?? []).map((meta) => [
          meta.id,
          { ...meta, responsaveis: responsaveisPorMeta.get(meta.id) ?? [] },
        ]),
      );
      const tarefasByPlano = new Map<string, Tarefa[]>();
      (tarefas ?? []).forEach((t) => {
        const arr = tarefasByPlano.get(t.plano_id) ?? [];
        arr.push(t as Tarefa);
        tarefasByPlano.set(t.plano_id, arr);
      });

      const resultado = (planos ?? []).map((p) => ({
        ...(p as Plano),
        meta: p.meta_id
          ? ((metaById.get(p.meta_id) as PlanoWithMeta["meta"]) ?? null)
          : null,
        tarefas: tarefasByPlano.get(p.id) ?? [],
      }))
      // Plano de meta arquivada some das telas do dia a dia. Derivado da
      // meta, nao marcado no plano: um segundo lugar para guardar
      // "arquivado" sairia do ar na primeira vez que alguem desarquivasse a
      // meta e esquecesse o plano. A consulta explícita pela meta pede
      // incluirArquivadas para ela rever as tarefas guardadas depois.
      .filter((p) => {
        if (incluirArquivadas) return true;
        const meta = p.meta_id ? metaById.get(p.meta_id) : null;
        return !meta?.arquivada_em;
      });

      // Metas cujo numero e CALCULADO, nao digitado: projeto conta planos
      // concluidos, habito conta cumprimentos das acoes. Precisam ser
      // recalculadas ao carregar, nao so quando alguem edita o plano — senao
      // a tela mostra um valor velho ate acontecer uma escrita qualquer, e
      // foi assim que uma meta com 18 execucoes ficou marcando 0%.
      const metasDerivadas = (metas ?? [])
        .filter(
          (meta) =>
            !meta.arquivada_em &&
            (meta.metric_type === "projeto" ||
              meta.metric_type === "habito" ||
              meta.unidade === "etapas"),
        )
        .map((meta) => meta.id);
      await Promise.all(
        metasDerivadas.map((metaId) => sincronizarEtapasDaMeta(metaId)),
      );
      return resultado;
    },
  });
}

/** Todas as execuções registradas (histórico completo, filtrado por período no cliente). */
export function useExecucoes() {
  return useQuery({
    queryKey: EXEC_KEY,
    queryFn: async (): Promise<Execucao[]> => {
      const { data, error } = await supabase
        .from("tarefa_execucoes")
        .select(
          "id, tarefa_id, agendamento_id, data_referencia, quantidade, observacao, tempo_real_minutos",
        )
        .order("data_referencia", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((e) => ({
        ...e,
        quantidade: Number(e.quantidade),
      })) as Execucao[];
    },
  });
}

/** Execução consolidada (0..1) dos planos vinculados a uma meta. */
export function useExecucaoDaMeta(metaId: string | undefined) {
  const { data: planos = [] } = usePlanos();
  const { data: execucoes = [] } = useExecucoes();
  const relevantes = planos.filter((p) => p.meta_id === metaId);
  const tarefas = relevantes.flatMap((p) => p.tarefas);
  return {
    planos: relevantes,
    tarefas,
    execucoes,
    pct: tarefas.length ? execucaoPlano(tarefas, execucoes) : null,
  };
}

export type NovoTarefaInput = {
  descricao: string;
  prazo?: string | null;
  frequencia?: string;
  quantidade_planejada?: number;
  execucoes_planejadas?: number;
  unidade?: string;
  impacto?: number;
  esforco?: number;
  responsavel_id?: string | null;
  data_inicio?: string | null;
  data_fim?: string | null;
  /** Estimativa por execução, em minutos. `null` = sem estimativa. */
  duracao_minutos?: number | null;
  horario_preferencial?: string | null;
  dias_semana?: number[] | null;
  /** Rotina mensal: por dia do mês ou por posição no mês ("primeira sexta"). */
  recorrencia_mensal?: string | null;
  /** 1 a 5, ou -1 para "última". */
  semana_do_mes?: number | null;
  /** 1 (segunda) a 7 (domingo). */
  dia_semana_mensal?: number | null;
  /** Menor ação concreta que destrava a tarefa (máx. 140 caracteres). */
  primeiro_passo?: string | null;
  /** Critério mínimo de entrega, contra o perfeccionismo (máx. 140 caracteres). */
  versao_minima?: string | null;
};

export type NovoPlanoInput = {
  titulo: string;
  meta_id?: string | null;
  tarefas: NovoTarefaInput[];
};

export function useCreatePlano() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: NovoPlanoInput) => {
      const { data: user } = await supabase.auth.getUser();
      const uid = user.user?.id;

      const { data: plano, error: pErr } = await supabase
        .from("planos_acao")
        .insert({
          titulo: input.titulo,
          meta_id: input.meta_id ?? null,
          criado_por: uid,
        })
        .select()
        .single();
      if (pErr) {
        throw new Error(pErr.message || "Não foi possível criar o plano.");
      }

      const taskRows = input.tarefas
        .filter((t) => t.descricao.trim().length > 0)
        .map((t, ordem) => ({
          plano_id: plano.id,
          descricao: t.descricao.trim(),
          prazo: t.prazo || null,
          ordem,
          frequencia: t.frequencia ?? "unica",
          quantidade_planejada: t.quantidade_planejada ?? 1,
          execucoes_planejadas: t.execucoes_planejadas ?? 1,
          unidade: t.unidade?.trim() ?? "",
          impacto: t.impacto ?? 5,
          esforco: t.esforco ?? 5,
          responsavel_id: t.responsavel_id ?? uid ?? null,
          data_inicio: t.data_inicio || null,
          data_fim: t.data_fim || null,
          duracao_minutos: t.duracao_minutos ?? null,
          horario_preferencial: t.horario_preferencial || null,
          dias_semana: t.dias_semana ?? null,
          recorrencia_mensal: t.recorrencia_mensal ?? "dia_do_mes",
          semana_do_mes: t.semana_do_mes ?? null,
          dia_semana_mensal: t.dia_semana_mensal ?? null,
          primeiro_passo: t.primeiro_passo?.trim() || null,
          versao_minima: t.versao_minima?.trim() || null,
        }));

      if (taskRows.length > 0) {
        const { error: tErr } = await supabase
          .from("plano_tarefas")
          .insert(taskRows);
        if (tErr) {
          // Evita deixar um plano vazio quando alguma tarefa não puder ser salva.
          await supabase.from("planos_acao").delete().eq("id", plano.id);
          throw new Error(
            tErr.message || "O plano foi validado, mas as ações não puderam ser salvas.",
          );
        }
      }
      await sincronizarEtapasDaMeta(input.meta_id);
      return plano as Plano;
    },

    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PLANOS_KEY });
      qc.invalidateQueries({ queryKey: ["metas"] });
    },
  });
}

export function useUpdatePlano() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      titulo,
      meta_id,
    }: {
      id: string;
      titulo: string;
      meta_id: string | null;
    }) => {
      const metaAnterior = await metaIdDoPlano(id);
      const { error } = await supabase
        .from("planos_acao")
        .update({ titulo: titulo.trim(), meta_id })
        .eq("id", id);
      if (error) throw error;

      const metasAfetadas = [
        ...new Set([metaAnterior, meta_id].filter(Boolean)),
      ] as string[];
      await Promise.all(
        metasAfetadas.map((meta) => sincronizarEtapasDaMeta(meta)),
      );
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PLANOS_KEY });
      qc.invalidateQueries({ queryKey: ["metas"] });
    },
  });
}

export function useToggleTarefa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      concluida,
    }: {
      id: string;
      concluida: boolean;
    }) => {
      const { data: tarefa } = await supabase
        .from("plano_tarefas")
        .select("plano_id")
        .eq("id", id)
        .maybeSingle();
      const { error } = await supabase
        .from("plano_tarefas")
        .update({ concluida })
        .eq("id", id);
      if (error) throw error;

      if (tarefa?.plano_id) {
        await sincronizarEtapasDaMeta(await metaIdDoPlano(tarefa.plano_id));
      }
    },
    onMutate: async ({ id, concluida }) => {
      await qc.cancelQueries({ queryKey: PLANOS_KEY });
      const prev = qc.getQueryData<PlanoWithMeta[]>(PLANOS_KEY);
      if (prev) {
        qc.setQueryData<PlanoWithMeta[]>(
          PLANOS_KEY,
          prev.map((p) => ({
            ...p,
            tarefas: p.tarefas.map((t) =>
              t.id === id ? { ...t, concluida } : t,
            ),
          })),
        );
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(PLANOS_KEY, ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: PLANOS_KEY });
      qc.invalidateQueries({ queryKey: ["metas"] });
    },
  });
}

export function useAddTarefa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      planoId,
      ordem,
      ...t
    }: NovoTarefaInput & { planoId: string; ordem: number }) => {
      const { data: user } = await supabase.auth.getUser();
      const uid = user.user?.id;
      const { error } = await supabase.from("plano_tarefas").insert({
        plano_id: planoId,
        ordem,
        descricao: t.descricao,
        prazo: t.prazo || null,
        frequencia: t.frequencia ?? "unica",
        quantidade_planejada: t.quantidade_planejada ?? 1,
        execucoes_planejadas: t.execucoes_planejadas ?? 1,
        unidade: t.unidade?.trim() ?? "",
        impacto: t.impacto ?? 5,
        esforco: t.esforco ?? 5,
        responsavel_id: t.responsavel_id ?? uid ?? null,
        data_inicio: t.data_inicio || null,
        data_fim: t.data_fim || null,
        duracao_minutos: t.duracao_minutos ?? null,
        horario_preferencial: t.horario_preferencial || null,
        dias_semana: t.dias_semana ?? null,
        recorrencia_mensal: t.recorrencia_mensal ?? "dia_do_mes",
        semana_do_mes: t.semana_do_mes ?? null,
        dia_semana_mensal: t.dia_semana_mensal ?? null,
        // Os dois estavam faltando aqui: acao criada pelo card do plano
        // perdia o primeiro passo e a versao minima sem avisar ninguem.
        primeiro_passo: t.primeiro_passo?.trim() || null,
        versao_minima: t.versao_minima?.trim() || null,
      });
      if (error) throw error;
      await sincronizarEtapasDaMeta(await metaIdDoPlano(planoId));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PLANOS_KEY });
      qc.invalidateQueries({ queryKey: ["metas"] });
    },
  });
}

/**
 * Exclui uma ação e todo o histórico vinculado a ela. As tabelas de execução
 * e agenda usam ON DELETE CASCADE; depois recalculamos a etapa da meta.
 */
export function useDeleteTarefa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data: tarefa, error: readError } = await supabase
        .from("plano_tarefas")
        .select("plano_id")
        .eq("id", id)
        .maybeSingle();
      if (readError) throw readError;
      if (!tarefa) throw new Error("A ação não foi encontrada.");

      const metaId = await metaIdDoPlano(tarefa.plano_id);
      const { error } = await supabase
        .from("plano_tarefas")
        .delete()
        .eq("id", id);
      if (error) throw error;

      await sincronizarEtapasDaMeta(metaId);
      return id;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PLANOS_KEY });
      qc.invalidateQueries({ queryKey: EXEC_KEY });
      qc.invalidateQueries({ queryKey: ["agendamentos"] });
      qc.invalidateQueries({ queryKey: ["metas"] });
    },
  });
}

/** Atualiza campos de uma ação existente (inclui duração/horário/dias). */
export function useUpdateTarefa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      ...patch
    }: {
      id: string;
      descricao?: string;
      prazo?: string | null;
      frequencia?: string;
      quantidade_planejada?: number;
      execucoes_planejadas?: number;
      unidade?: string;
      impacto?: number;
      esforco?: number;
      responsavel_id?: string | null;
      data_inicio?: string | null;
      data_fim?: string | null;
      duracao_minutos?: number | null;
      horario_preferencial?: string | null;
      dias_semana?: number[] | null;
      recorrencia_mensal?: string | null;
      semana_do_mes?: number | null;
      dia_semana_mensal?: number | null;
      primeiro_passo?: string | null;
      versao_minima?: string | null;
    }) => {
      const { data: anterior, error: readError } = await supabase
        .from("plano_tarefas")
        .select(
          "frequencia,data_inicio,data_fim,duracao_minutos,horario_preferencial,dias_semana,responsavel_id,recorrencia_mensal,semana_do_mes,dia_semana_mensal",
        )
        .eq("id", id)
        .single();
      if (readError) throw readError;

      const horaAnterior = anterior.horario_preferencial?.slice(0, 5) ?? null;
      const horaNova = patch.horario_preferencial?.slice(0, 5) ?? null;
      const diasAnteriores = JSON.stringify(anterior.dias_semana ?? null);
      const diasNovos = JSON.stringify(patch.dias_semana ?? null);
      const agendaMudou =
        (patch.frequencia !== undefined &&
          patch.frequencia !== anterior.frequencia) ||
        (patch.data_inicio !== undefined &&
          patch.data_inicio !== anterior.data_inicio) ||
        (patch.data_fim !== undefined &&
          patch.data_fim !== anterior.data_fim) ||
        (patch.duracao_minutos !== undefined &&
          patch.duracao_minutos !== anterior.duracao_minutos) ||
        (patch.horario_preferencial !== undefined &&
          horaNova !== horaAnterior) ||
        (patch.dias_semana !== undefined && diasNovos !== diasAnteriores) ||
        // Trocar "todo dia 10" por "toda primeira sexta" muda as datas sem
        // mexer em nenhum dos campos acima. Sem estas três comparações a
        // regra nova ficaria salva e a agenda continuaria com as datas velhas.
        (patch.recorrencia_mensal !== undefined &&
          patch.recorrencia_mensal !== anterior.recorrencia_mensal) ||
        (patch.semana_do_mes !== undefined &&
          patch.semana_do_mes !== anterior.semana_do_mes) ||
        (patch.dia_semana_mensal !== undefined &&
          patch.dia_semana_mensal !== anterior.dia_semana_mensal);
      const responsavelMudou =
        patch.responsavel_id !== undefined &&
        patch.responsavel_id !== anterior.responsavel_id;

      if (agendaMudou && responsavelMudou) {
        throw new Error(
          "Altere primeiro a rotina e salve. Depois, reabra a ação para trocar o responsável.",
        );
      }

      const { error } = await supabase
        .from("plano_tarefas")
        .update(patch)
        .eq("id", id);
      if (error) throw error;

      if (agendaMudou) {
        // Ocorrências futuras geradas automaticamente precisam refletir a
        // nova configuração. Histórico e agendamentos manuais são preservados.
        const hoje = new Date().toISOString().slice(0, 10);
        const { error: agendaError } = await supabase
          .from("tarefa_agendamentos")
          .delete()
          .eq("tarefa_id", id)
          .in("observacao", ["Gerado pela recorrência", "Ocorrência cancelada"])
          .gte("data", hoje);
        if (agendaError) throw agendaError;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PLANOS_KEY });
      qc.invalidateQueries({ queryKey: ["agendamentos"] });
    },
  });
}

/** Registra o realizado de uma ação em uma data (histórico preservado). */
/**
 * Para o cronômetro que tenha ficado rodando na ação concluída.
 *
 * Registrar execução acontece por quatro caminhos — Hoje, Calendário, o card
 * do plano e o modal "Registrar realizado". Só os dois primeiros paravam o
 * relógio. Concluindo pelos outros dois, o bloco ficava riscado com o
 * cronômetro correndo, e a tela Hoje esconde os botões do bloco concluído:
 * sobrava um relógio que ninguém conseguia parar.
 *
 * Por isso mora aqui, no funil por onde toda execução passa, e não em cada
 * tela: tela nova herda o conserto em vez de repetir o bug.
 */
async function pararCronometroDoDia(tarefaId: string, data: string) {
  const { data: rodando } = await supabase
    .from("tarefa_agendamentos")
    .select("id, cronometro_iniciado_em, cronometro_segundos")
    .eq("tarefa_id", tarefaId)
    .eq("data", data)
    .not("cronometro_iniciado_em", "is", null);

  for (const item of rodando ?? []) {
    const desde = new Date(item.cronometro_iniciado_em as string).getTime();
    const decorrido = Number.isFinite(desde)
      ? Math.max(0, Math.floor((Date.now() - desde) / 1000))
      : 0;
    await supabase
      .from("tarefa_agendamentos")
      .update({
        cronometro_iniciado_em: null,
        cronometro_segundos:
          Number(item.cronometro_segundos ?? 0) + decorrido,
      })
      .eq("id", item.id);
  }
}

export function useRegistrarExecucao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      tarefaId,
      quantidade,
      data,
      observacao,
      tempoRealMinutos,
      agendamentoId,
    }: {
      tarefaId: string;
      quantidade: number;
      data: string;
      observacao?: string | null;
      /** Tempo real gasto — nunca substitui a estimativa da ação. */
      tempoRealMinutos?: number | null;
      /** Evita que o mesmo bloco do calendário seja concluído duas vezes. */
      agendamentoId?: string | null;
    }) => {
      const { data: user } = await supabase.auth.getUser();
      const uid = user.user?.id;
      if (!uid) throw new Error("Sessão expirada — faça login novamente.");
      const { error } = await supabase.from("tarefa_execucoes").insert({
        tarefa_id: tarefaId,
        agendamento_id: agendamentoId ?? null,
        quantidade,
        data_referencia: data,
        observacao: observacao?.trim() || null,
        tempo_real_minutos: tempoRealMinutos ?? null,
        registrado_por: uid,
      });
      if (error) throw error;
      await pararCronometroDoDia(tarefaId, data);
      // Meta de hábito anda com a execução: sem isto ela só atualizaria
      // quando uma ação fosse criada ou apagada.
      const { data: tarefa } = await supabase
        .from("plano_tarefas").select("plano_id").eq("id", tarefaId).maybeSingle();
      if (tarefa?.plano_id) await sincronizarEtapasDaMeta(await metaIdDoPlano(tarefa.plano_id));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EXEC_KEY });
      qc.invalidateQueries({ queryKey: PLANOS_KEY });
      qc.invalidateQueries({ queryKey: ["metas"] });
    },
  });
}

/**
 * Desfaz UM registro: a execução ligada a um bloco da agenda, ou uma execução
 * específica quando ela foi registrada direto no plano.
 *
 * A meta de hábito é recalculada no fim, senão o cumprimento desmarcado
 * continuaria contando no resultado.
 */
export function useDesfazerExecucao() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      tarefaId,
      ...alvo
    }: { tarefaId: string } & (
      | { agendamentoId: string }
      | { execucaoId: string }
    )) => {
      const apagar = supabase.from("tarefa_execucoes").delete();
      const { data: apagadas, error } = await ("execucaoId" in alvo
        ? apagar.eq("id", alvo.execucaoId)
        : apagar.eq("agendamento_id", alvo.agendamentoId)
      ).select("id");
      if (error) throw error;
      // Sem permissão o banco não devolve erro, só não apaga nada.
      if (!apagadas?.length) throw new Error("Não foi possível desfazer este registro.");
      const { data: tarefa } = await supabase
        .from("plano_tarefas").select("plano_id").eq("id", tarefaId).maybeSingle();
      if (tarefa?.plano_id) await sincronizarEtapasDaMeta(await metaIdDoPlano(tarefa.plano_id));
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EXEC_KEY });
      qc.invalidateQueries({ queryKey: PLANOS_KEY });
      qc.invalidateQueries({ queryKey: ["metas"] });
    },
  });
}

export function useDeletePlano() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const metaId = await metaIdDoPlano(id);
      const { error } = await supabase
        .from("planos_acao")
        .delete()
        .eq("id", id);
      if (error) throw error;
      await sincronizarEtapasDaMeta(metaId);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: PLANOS_KEY });
      qc.invalidateQueries({ queryKey: ["metas"] });
    },
  });
}
