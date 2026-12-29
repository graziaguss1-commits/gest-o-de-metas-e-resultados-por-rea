import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Plus, Trash2, Pencil, Check } from "lucide-react";
import { toast } from "sonner";
import type { RecorrenciaMensal } from "@/lib/agenda";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  useAddTarefa,
  useDeletePlano,
  useDeleteTarefa,
  useDesfazerExecucao,
  useExecucoes,
  useRegistrarExecucao,
  useToggleTarefa,
  type PlanoWithMeta,
} from "@/hooks/usePlanos";
import { useAuth } from "@/hooks/useAuth";
import {
  execucaoPlano,
  execucaoTarefa,
  FREQUENCIAS,
  FREQUENCIA_LABEL,
  getFrequencia,
  tarefaEmDia,
  type Execucao,
  type Frequencia,
} from "@/lib/execucao";
import { todayISO, type MembroResumo, type Tarefa } from "@/lib/metas";
import {
  configuracaoRecorrenciaCompleta,
  diasSemanaisCompletos,
  diasRecorrenciaPersistida,
  formatDuracao,
  hhmm,
  labelMomentoRecorrencia,
} from "@/lib/agenda";
import { AgendarAcaoModal } from "@/components/planos/AgendarAcaoModal";
import { rotuloMarcarRealizado } from "@/lib/planosMeta";
import { RecorrenciaAgendaFields } from "@/components/planos/RecorrenciaAgendaFields";
import { EditarPlanoModal } from "@/components/planos/EditarPlanoModal";
import { EditarTarefaModal } from "@/components/planos/EditarTarefaModal";
import { ImpactoEsforcoPicker } from "@/components/actions/ImpactoEsforcoPicker";
import {
  nomeResponsavel,
  ResponsavelSelect,
} from "@/components/shared/ResponsaveisPicker";
import { CalendarClock } from "lucide-react";

const BOTAO =
  "h-11 rounded-[10px] border-[rgba(20,20,24,0.16)] bg-white px-3 text-[12px] font-bold text-[#1C1C1E] hover:bg-[#F7ECE5] hover:text-[#1C1C1E] sm:h-9";
const ICONE =
  "h-11 w-11 rounded-[10px] text-[#55555C] hover:bg-[#F7ECE5] sm:h-9 sm:w-9";

export function PlanoCard({ plano }: { plano: PlanoWithMeta }) {
  const toggleTarefa = useToggleTarefa();
  const addTarefa = useAddTarefa();
  const deletePlano = useDeletePlano();
  const { data: execucoes = [] } = useExecucoes();
  const { isAdmin, user, profile } = useAuth();
  const responsaveis: MembroResumo[] = plano.meta?.responsaveis?.length
    ? plano.meta.responsaveis
    : user?.id
      ? [
          {
            id: user.id,
            full_name: profile?.full_name ?? "Você",
            avatar_url: profile?.avatar_url ?? null,
          },
        ]
      : [];
  const responsavelPadrao =
    responsaveis.find((responsavel) => responsavel.id === user?.id)?.id ??
    responsaveis[0]?.id ??
    "";
  const somenteLeitura = !!plano.meta?.arquivada_em;
  const podeGerenciarPlano =
    !somenteLeitura && (isAdmin || plano.criado_por === user?.id);
  const [adding, setAdding] = useState(false);
  const [editarPlanoOpen, setEditarPlanoOpen] = useState(false);
  const [nova, setNova] = useState({
    descricao: "",
    prazo: "",
    frequencia: "unica" as Frequencia,
    quantidade: "1",
    execucoes: 1,
    unidade: "",
    impacto: 5,
    esforco: 5,
    duracao: null as number | null,
    horario: "",
    dias: null as number[] | null,
    mensal: { recorrencia_mensal: "dia_do_mes", semana_do_mes: null, dia_semana_mensal: null } as RecorrenciaMensal,
    responsavelId: user?.id ?? "",
  });

  const total = plano.tarefas.length;
  // Em dia, não "marcadas": rotina nunca fica concluída, então contar
  // `concluida` mostrava 0 de 3 mesmo com a rotina do dia cumprida.
  const done = plano.tarefas.filter((t) => tarefaEmDia(t, execucoes)).length;
  // Execução = média ponderada pelo impacto das ações (ver src/lib/execucao.ts)
  const pct = Math.round(execucaoPlano(plano.tarefas, execucoes) * 100);

  const submitNova = async (e: FormEvent) => {
    e.preventDefault();
    const txt = nova.descricao.trim();
    if (!txt) return;
    const responsavelId = nova.responsavelId || responsavelPadrao;
    if (!responsavelId)
      return toast.error("Selecione quem executará esta ação.");
    if (
      nova.frequencia !== "unica" &&
      !configuracaoRecorrenciaCompleta(
        nova.frequencia,
        nova.duracao,
        nova.horario,
        nova.dias,
        nova.mensal,
      )
    ) {
      return toast.error("Defina o dia, o horário e a duração da rotina.");
    }
    if (!diasSemanaisCompletos(nova.frequencia, nova.execucoes, nova.dias)) {
      return toast.error(
        `Escolha ${nova.execucoes} ${nova.execucoes === 1 ? "dia" : "dias"} para esta rotina semanal.`,
      );
    }
    try {
      await addTarefa.mutateAsync({
        planoId: plano.id,
        descricao: txt,
        ordem: total,
        prazo: nova.frequencia === "unica" ? nova.prazo || null : null,
        data_inicio: nova.frequencia !== "unica" ? todayISO() : null,
        data_fim: nova.frequencia !== "unica" ? nova.prazo || null : null,
        frequencia: nova.frequencia,
        quantidade_planejada:
          nova.frequencia === "unica" ? 1 : Number(nova.quantidade.replace(",", ".")) || 1,
        execucoes_planejadas: nova.execucoes,
        unidade: nova.frequencia === "unica" ? "" : nova.unidade.trim(),
        impacto: nova.impacto,
        esforco: nova.esforco,
        responsavel_id: responsavelId,
        duracao_minutos: nova.duracao,
        horario_preferencial: nova.horario || null,
        dias_semana: nova.frequencia !== "unica" ? nova.dias : null,
        recorrencia_mensal: nova.mensal.recorrencia_mensal ?? "dia_do_mes",
        semana_do_mes: nova.mensal.semana_do_mes ?? null,
        dia_semana_mensal: nova.mensal.dia_semana_mensal ?? null,
      });
      setNova({
        descricao: "",
        prazo: "",
        frequencia: "unica",
        quantidade: "1",
        execucoes: 1,
        unidade: "",
        impacto: 5,
        esforco: 5,
        duracao: null,
        horario: "",
        dias: null,
        mensal: { recorrencia_mensal: "dia_do_mes", semana_do_mes: null, dia_semana_mensal: null },
        responsavelId: responsavelPadrao,
      });
      setAdding(false);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Erro ao adicionar ação";
      toast.error(message);
    }
  };

  return (
    <section
      aria-label={`Ações do plano ${plano.titulo}`}
      className="calendario-card space-y-3 p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-60">
          <h2 className="calendario-title text-[19px] leading-tight">
            {plano.titulo}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#55555C]">
            {plano.meta && (
              <Link
                to={`/metas/${plano.meta.id}/analise`}
                className="font-semibold text-[#76574A] hover:underline"
              >
                Meta: {plano.meta.nome}
              </Link>
            )}
            <span>
              {done} de {total} em dia · {pct}% executado
            </span>
          </div>
        </div>
        <div className="flex gap-2">
          {!somenteLeitura && (
            <Button
              type="button"
              variant="outline"
              className={BOTAO}
              onClick={() => setEditarPlanoOpen(true)}
            >
              Editar plano
            </Button>
          )}
          {podeGerenciarPlano && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button type="button" variant="outline" className={BOTAO}>
                  Excluir plano
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    Excluir plano "{plano.titulo}"?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    Todas as ações vinculadas e seus registros de execução serão
                    removidos. Esta ação não pode ser desfeita.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={async () => {
                      try {
                        await deletePlano.mutateAsync(plano.id);
                        toast.success("Plano excluído");
                      } catch (e) {
                        const message =
                          e instanceof Error ? e.message : "Erro ao excluir";
                        toast.error(message);
                      }
                    }}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    Excluir
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      {somenteLeitura && (
        <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
          Tarefas guardadas para consulta. Reabra a meta se precisar voltar a
          executar alguma delas.
        </p>
      )}

      {/* ações */}
      {total === 0 ? (
        <p className="text-sm text-muted-foreground py-2">
          {somenteLeitura
            ? "Nenhuma ação guardada neste plano."
            : "Nenhuma ação ainda. Adicione abaixo."}
        </p>
      ) : (
        <ul className="space-y-2">
          {plano.tarefas.map((t) => (
            <TarefaLinha
              key={t.id}
              tarefa={t}
              execucoes={execucoes}
              onToggle={(v) => toggleTarefa.mutate({ id: t.id, concluida: v })}
              responsaveis={responsaveis}
              currentUserId={user?.id ?? null}
              podeExcluir={podeGerenciarPlano}
              somenteLeitura={somenteLeitura}
            />
          ))}
        </ul>
      )}

      {/* nova ação */}
      {somenteLeitura ? null : adding ? (
        <form onSubmit={submitNova} className="space-y-2 pt-1">
          <Input
            autoFocus
            value={nova.descricao}
            onChange={(e) => setNova({ ...nova, descricao: e.target.value })}
            placeholder="Ex: Prospectar pessoas"
            className="h-8"
          />
          <div className="space-y-1">
            <span className="text-xs font-medium">
              Responsável pela execução *
            </span>
            <ResponsavelSelect
              membros={responsaveis}
              value={nova.responsavelId || responsavelPadrao}
              onChange={(responsavelId) => setNova({ ...nova, responsavelId })}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Select
              value={nova.frequencia}
              onValueChange={(value) => {
                const frequencia = value as Frequencia;
                setNova({
                  ...nova,
                  frequencia,
                  dias: frequencia === "diaria" ? [1, 2, 3, 4, 5] : null,
                });
              }}
            >
              <SelectTrigger className="h-8 w-[130px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FREQUENCIAS.map((f) => (
                  <SelectItem key={f} value={f}>
                    {FREQUENCIA_LABEL[f]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {nova.frequencia !== "unica" && (
              <>
                <Input
                  type="number"
                  min={1}
                  value={nova.quantidade}
                  onChange={(e) => setNova({ ...nova, quantidade: e.target.value })}
                  className="h-8 w-[80px]"
                  aria-label="Quantidade planejada"
                />
                <Input
                  value={nova.unidade}
                  onChange={(e) => setNova({ ...nova, unidade: e.target.value })}
                  placeholder="pessoas prospectadas"
                  className="h-8 flex-1 min-w-[140px]"
                />
              </>
            )}
            <Input
              type="date"
              value={nova.prazo}
              onChange={(e) => setNova({ ...nova, prazo: e.target.value })}
              className="h-8 w-[140px]"
            />
          </div>
          <ImpactoEsforcoPicker
            impacto={nova.impacto}
            esforco={nova.esforco}
            onImpactoChange={(impacto) => setNova({ ...nova, impacto })}
            onEsforcoChange={(esforco) => setNova({ ...nova, esforco })}
            compact
          />
          <RecorrenciaAgendaFields
            frequencia={nova.frequencia}
            execucoes={nova.execucoes}
            duracao={nova.duracao}
            horario={nova.horario}
            dias={nova.dias}
            onDuracaoChange={(duracao) => setNova({ ...nova, duracao })}
            onExecucoesChange={(execucoes) => setNova({ ...nova, execucoes })}
            onHorarioChange={(horario) => setNova({ ...nova, horario })}
            onDiasChange={(dias) => setNova({ ...nova, dias })}
            mensal={nova.mensal}
            onMensalChange={(mensal) => setNova({ ...nova, mensal })}
            compact
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={!nova.descricao.trim()}>
              Adicionar
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setAdding(false)}
            >
              Cancelar
            </Button>
          </div>
        </form>
      ) : (
        <Button
          type="button"
          variant="outline"
          className={`${BOTAO} w-full`}
          onClick={() => {
            setNova((atual) => ({
              ...atual,
              responsavelId: atual.responsavelId || responsavelPadrao,
            }));
            setAdding(true);
          }}
        >
          <Plus className="h-3.5 w-3.5 mr-1" />
          Adicionar ação
        </Button>
      )}

      <EditarPlanoModal
        open={editarPlanoOpen}
        onOpenChange={setEditarPlanoOpen}
        plano={plano}
      />
    </section>
  );
}

function TarefaLinha({
  tarefa,
  execucoes,
  onToggle,
  responsaveis,
  currentUserId,
  podeExcluir,
  somenteLeitura = false,
}: {
  tarefa: Tarefa;
  execucoes: Execucao[];
  onToggle: (v: boolean) => void;
  responsaveis: MembroResumo[];
  currentUserId: string | null;
  podeExcluir: boolean;
  somenteLeitura?: boolean;
}) {
  const registrar = useRegistrarExecucao();
  const desfazer = useDesfazerExecucao();
  const deleteTarefa = useDeleteTarefa();
  const [valor, setValor] = useState("");
  const [agendarOpen, setAgendarOpen] = useState(false);
  const [editarOpen, setEditarOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const freq = getFrequencia(tarefa);
  const exec = execucaoTarefa(tarefa, execucoes);
  const diasRecorrencia = diasRecorrenciaPersistida(freq, tarefa.dias_semana);
  const momentoRecorrencia = labelMomentoRecorrencia(freq, diasRecorrencia, tarefa);
  const execucoesAgenda = Math.max(1, Number(tarefa.execucoes_planejadas ?? 1));
  // Única com quantidade 1 é feita ou não feita: contar "0 de 1" confundia.
  const mensuravel =
    freq !== "unica" || Number(tarefa.quantidade_planejada ?? 1) > 1;
  const podeExecutar =
    !somenteLeitura &&
    (!tarefa.responsavel_id || tarefa.responsavel_id === currentUserId);
  const responsavelNome = nomeResponsavel(responsaveis, tarefa.responsavel_id);

  const registrarQuantidade = async (quantidade: number) => {
    await registrar.mutateAsync({
      tarefaId: tarefa.id,
      quantidade,
      data: todayISO(),
    });
  };

  const marcarRealizado = async () => {
    try {
      await registrarQuantidade(1);
      const novoRealizado = exec.realizado + 1;
      toast.success(
        novoRealizado >= exec.planejado
          ? "Realizado registrado. Período cumprido."
          : `Realizado registrado. Agora ${novoRealizado} de ${exec.planejado} ${exec.periodoLabel}.`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao registrar");
    }
  };

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    const num = Number(valor.replace(",", "."));
    if (!Number.isFinite(num) || num <= 0)
      return toast.error("Informe uma quantidade maior que zero.");
    try {
      await registrarQuantidade(num);
      setValor("");
      setManualOpen(false);
      toast.success("Execução registrada");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao registrar");
    }
  };

  const feita = tarefaEmDia(tarefa, execucoes);
  // O registro mais novo é o do período atual: é ele que o Desfazer tira.
  const ultimoRegistro = execucoes
    .filter((e) => e.tarefa_id === tarefa.id)
    .sort((a, b) => b.data_referencia.localeCompare(a.data_referencia))[0];
  const ocupado = registrar.isPending || desfazer.isPending;

  const aoMarcar = async () => {
    if (freq === "unica" && !mensuravel) {
      onToggle(!tarefa.concluida);
      return;
    }
    if (!feita) {
      await marcarRealizado();
      return;
    }
    if (freq === "unica") {
      onToggle(false);
      return;
    }
    if (!ultimoRegistro) return;
    try {
      await desfazer.mutateAsync({
        tarefaId: tarefa.id,
        execucaoId: ultimoRegistro.id,
      });
      toast.success("Registro desfeito.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao desfazer");
    }
  };

  const detalhes = [
    formatDuracao(tarefa.duracao_minutos)
      ? `${formatDuracao(tarefa.duracao_minutos)} por execução`
      : "Sem duração estimada",
    hhmm(tarefa.horario_preferencial) &&
      `horário ${hhmm(tarefa.horario_preferencial)}`,
    momentoRecorrencia,
    execucoesAgenda > 1 &&
      `${execucoesAgenda} execuções ${FREQUENCIA_LABEL[freq].toLowerCase()}`,
    tarefa.prazo &&
      `prazo ${new Date(`${tarefa.prazo}T12:00:00`).toLocaleDateString("pt-BR")}`,
  ].filter(Boolean) as string[];

  return (
    <li className="rounded-[14px] border border-[rgba(20,20,24,0.12)] bg-white p-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:gap-4">
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
          <div>
            <h3
              className={`text-[13px] font-bold leading-snug ${feita ? "text-[#66666D] line-through" : "text-[#1C1C1E]"}`}
            >
              {tarefa.descricao}
            </h3>
            {responsaveis.length > 1 && (
              <div className="mt-0.5 text-[11px] text-[#55555C]">
                Responsável: {responsavelNome}
              </div>
            )}
          </div>

          {somenteLeitura ? (
            <span className="text-[11px] text-[#55555C]">Guardada para consulta</span>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {podeExecutar ? (
                <Button
                  type="button"
                  className="h-11 rounded-[10px] bg-[#DFE8DF] px-3 text-[12px] font-bold !text-[#22422F] hover:bg-[#D2DFD2] sm:h-9"
                  disabled={ocupado}
                  onClick={() => void aoMarcar()}
                >
                  {!feita && <Check className="mr-1 h-3.5 w-3.5" />}
                  {ocupado
                    ? "Salvando"
                    : feita
                      ? "Desfazer"
                      : rotuloMarcarRealizado(tarefa.quantidade_planejada)}
                </Button>
              ) : (
                <span className="text-[11px] text-[#55555C]">
                  O registro será feito por {responsavelNome}
                </span>
              )}
              {podeExecutar && mensuravel && !manualOpen && (
                <Button
                  type="button"
                  variant="outline"
                  className={BOTAO}
                  onClick={() => setManualOpen(true)}
                >
                  Outra quantidade
                </Button>
              )}
              {podeExecutar && (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Editar ação"
                    aria-label={`Editar ${tarefa.descricao}`}
                    className={ICONE}
                    onClick={() => setEditarOpen(true)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Agendar no calendário"
                    aria-label={`Agendar ${tarefa.descricao}`}
                    className={ICONE}
                    onClick={() => setAgendarOpen(true)}
                  >
                    <CalendarClock className="h-4 w-4" />
                  </Button>
                </>
              )}
              {podeExcluir && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      title="Excluir ação"
                      aria-label={`Excluir ${tarefa.descricao}`}
                      className={`${ICONE} hover:text-destructive`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        Excluir a ação “{tarefa.descricao}”?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        Os horários do calendário e os registros de execução desta
                        ação também serão excluídos. O plano continuará existindo.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        disabled={deleteTarefa.isPending}
                        onClick={async () => {
                          try {
                            await deleteTarefa.mutateAsync(tarefa.id);
                            toast.success("Ação excluída");
                          } catch (error) {
                            toast.error(
                              error instanceof Error
                                ? error.message
                                : "Não foi possível excluir a ação",
                            );
                          }
                        }}
                      >
                        {deleteTarefa.isPending ? "Excluindo…" : "Excluir ação"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          )}

          {manualOpen && podeExecutar && (
            <form onSubmit={salvar} className="flex flex-wrap items-center gap-1.5">
              <Input
                autoFocus
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                placeholder="Quantidade"
                aria-label="Quantidade realizada"
                inputMode="decimal"
                className="h-11 w-[110px] rounded-[10px] text-[12px] sm:h-9 md:text-[12px]"
              />
              <Button
                type="submit"
                variant="outline"
                className={BOTAO}
                disabled={!valor || registrar.isPending}
              >
                Registrar
              </Button>
              <Button
                type="button"
                variant="outline"
                className={BOTAO}
                onClick={() => setManualOpen(false)}
              >
                Cancelar
              </Button>
            </form>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-[rgba(20,20,24,0.10)] pt-2 text-[11px] leading-snug text-[#4A4A50] sm:w-[200px] sm:shrink-0 sm:flex-col sm:flex-nowrap sm:items-start sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
          <span className="rounded-full bg-[#EEF0F4] px-2.5 py-0.5 font-bold text-[#1C1C1E]">
            {FREQUENCIA_LABEL[freq]}
          </span>
          {detalhes.map((texto) => (
            <span key={texto}>{texto}</span>
          ))}
          <span className="font-semibold text-[#7A5A1E]">
            {freq === "unica" && !mensuravel
              ? tarefa.concluida
                ? "Concluída"
                : "A fazer"
              : `${exec.texto} (${exec.periodoLabel})`}
          </span>
        </div>
      </div>

      <EditarTarefaModal
        open={editarOpen}
        onOpenChange={setEditarOpen}
        tarefa={tarefa}
        responsaveis={responsaveis}
      />
      <AgendarAcaoModal
        open={agendarOpen}
        onOpenChange={setAgendarOpen}
        tarefa={tarefa}
        dataInicial={todayISO()}
      />
    </li>
  );
}
