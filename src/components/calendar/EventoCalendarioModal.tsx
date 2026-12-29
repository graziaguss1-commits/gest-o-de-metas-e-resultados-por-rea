import { useEffect, useState } from "react";
import { CalendarClock, CalendarX2, Repeat2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ehBloqueio } from "@/lib/bloqueio";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useCancelarOcorrencia,
  useRemoverAgendamento,
} from "@/hooks/useAgendamentos";
import { useScheduleAction, type ActionItem } from "@/hooks/useActions";
import {
  useExcluirCompromisso,
  useTirarDiaDoCompromisso,
  useRemarcarDaquiEmDiante,
  type Compromisso,
} from "@/hooks/useCompromissos";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUpdateTarefa } from "@/hooks/usePlanos";
import { formatDuracao, hhmm, horaFim, type Agendamento } from "@/lib/agenda";
import { isoLocal } from "@/lib/hoje";
import type { Tarefa } from "@/lib/metas";

type TarefaCalendario = Tarefa & {
  area?: string;
  meta?: string | null;
};

export type EventoCalendarioSelecionado =
  | {
      tipo: "plano";
      agendamento: Agendamento;
      tarefa: TarefaCalendario;
    }
  | { tipo: "avulsa"; action: ActionItem }
  | { tipo: "compromisso"; compromisso: Compromisso };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  evento: EventoCalendarioSelecionado | null;
  onReagendarPlano: (
    agendamento: Agendamento,
    tarefa: TarefaCalendario,
  ) => void;
  onReagendarAvulsa: (action: ActionItem) => void;
};

const recorrente = (frequencia?: string | null) =>
  ["diaria", "semanal", "mensal"].includes(frequencia ?? "");

const dataAmigavel = (data: string) =>
  new Date(`${data}T12:00:00`).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
  });

export function EventoCalendarioModal({
  open,
  onOpenChange,
  evento,
  onReagendarPlano,
  onReagendarAvulsa,
}: Props) {
  const cancelarOcorrencia = useCancelarOcorrencia();
  const removerAgendamento = useRemoverAgendamento();
  const updateTarefa = useUpdateTarefa();
  const scheduleAction = useScheduleAction();
  const excluirCompromisso = useExcluirCompromisso();
  const tirarDia = useTirarDiaDoCompromisso();
  const remarcar = useRemarcarDaquiEmDiante();
  const pending =
    tirarDia.isPending ||
    cancelarOcorrencia.isPending ||
    removerAgendamento.isPending ||
    updateTarefa.isPending ||
    scheduleAction.isPending ||
    excluirCompromisso.isPending ||
    remarcar.isPending;

  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState({ data: "", inicio: "", fim: "" });

  const compromisso = evento?.tipo === "compromisso" ? evento.compromisso : null;
  // Primitivos nas dependências, não o objeto `evento`: o pai o recria a
  // cada render, e um efeito que escreve estado com objeto na dependência
  // se realimenta sem parar.
  const compromissoId = compromisso?.id ?? null;
  const compromissoData = compromisso?.data ?? "";
  const compromissoInicio = compromisso?.hora_inicio ?? "";
  const compromissoFim = compromisso?.hora_fim ?? "";

  // Reabrir o modal noutro compromisso não pode herdar o formulário do
  // anterior: seria salvar o horário de um evento em cima de outro.
  useEffect(() => {
    setEditando(false);
    if (!open || !compromissoId) return;
    setForm({
      data: compromissoData,
      inicio: hhmm(compromissoInicio),
      fim: hhmm(compromissoFim),
    });
  }, [open, compromissoId, compromissoData, compromissoInicio, compromissoFim]);

  const fechar = () => onOpenChange(false);
  const executar = async (acao: () => Promise<unknown>, sucesso: string) => {
    try {
      await acao();
      toast.success(sucesso);
      fechar();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Não foi possível atualizar a agenda",
      );
    }
  };

  if (!evento) return null;

  const titulo =
    evento.tipo === "plano"
      ? evento.tarefa.descricao
      : evento.tipo === "avulsa"
        ? evento.action.descricao
        : evento.compromisso.titulo;
  const data =
    evento.tipo === "plano"
      ? evento.agendamento.data
      : evento.tipo === "avulsa"
        ? evento.action.data_agendada
        : evento.compromisso.data;
  const inicio =
    evento.tipo === "plano"
      ? hhmm(evento.agendamento.hora_inicio)
      : evento.tipo === "avulsa"
        ? hhmm(evento.action.hora_inicio)
        : hhmm(evento.compromisso.hora_inicio);
  const fim =
    evento.tipo === "plano"
      ? horaFim(inicio, evento.agendamento.duracao_minutos)
      : evento.tipo === "avulsa"
        ? horaFim(inicio, evento.action.duracao_minutos ?? 0)
        : hhmm(evento.compromisso.hora_fim);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Opções do calendário</DialogTitle>
          <DialogDescription>
            Edite o horário ou remova este bloco da sua agenda.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-xl border bg-muted/25 p-4">
          <div className="text-sm font-semibold">{titulo}</div>
          <div className="mt-1 text-xs capitalize text-muted-foreground">
            {data ? dataAmigavel(data) : "Sem data"} · {inicio}–{fim}
            {evento.tipo === "plano"
              ? ` · ${formatDuracao(evento.agendamento.duracao_minutos)}`
              : ""}
          </div>
        </div>

        <div className="space-y-2">
          {evento.tipo === "plano" && (
            <>
              <Button
                type="button"
                variant="outline"
                className="w-full justify-start"
                disabled={pending}
                onClick={() => {
                  fechar();
                  onReagendarPlano(evento.agendamento, evento.tarefa);
                }}
              >
                <CalendarClock className="mr-2 h-4 w-4" />
                Alterar dia ou horário
              </Button>

              {recorrente(evento.tarefa.frequencia) ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-start border-destructive/35 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    disabled={pending}
                    onClick={() =>
                      executar(
                        () =>
                          cancelarOcorrencia.mutateAsync(evento.agendamento.id),
                        "Ocorrência removida somente deste dia",
                      )
                    }
                  >
                    <CalendarX2 className="mr-2 h-4 w-4" />
                    Remover somente deste dia
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    className="w-full justify-start"
                    disabled={pending}
                    onClick={() =>
                      executar(async () => {
                        await updateTarefa.mutateAsync({
                          id: evento.tarefa.id,
                          frequencia: "unica",
                          data_inicio: null,
                          data_fim: null,
                          horario_preferencial: null,
                          dias_semana: null,
                        });
                        await removerAgendamento.mutateAsync(
                          evento.agendamento.id,
                        );
                      }, "Rotina encerrada e removida dos próximos dias")
                    }
                  >
                    <Repeat2 className="mr-2 h-4 w-4" />
                    Parar rotina e remover próximos dias
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  variant="destructive"
                  className="w-full justify-start"
                  disabled={pending}
                  onClick={() =>
                    executar(
                      () =>
                        removerAgendamento.mutateAsync(evento.agendamento.id),
                      "Ação removida do calendário",
                    )
                  }
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Remover do calendário
                </Button>
              )}
            </>
          )}

          {evento.tipo === "avulsa" && (
            <>
              <Button
                type="button"
                variant="outline"
                className="w-full justify-start"
                disabled={pending}
                onClick={() => {
                  fechar();
                  onReagendarAvulsa(evento.action);
                }}
              >
                <CalendarClock className="mr-2 h-4 w-4" />
                Alterar dia ou horário
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="w-full justify-start"
                disabled={pending}
                onClick={() =>
                  executar(
                    () =>
                      scheduleAction.mutateAsync({
                        id: evento.action.id,
                        data: null,
                        horaInicio: null,
                        duracaoMinutos: null,
                      }),
                    "Prioridade removida do calendário",
                  )
                }
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Remover do calendário
              </Button>
            </>
          )}

          {evento.tipo === "compromisso" && (
            <>
              {/* Compromisso era o único tipo sem edição: só dava para
                  excluir e recriar. A tabela não guarda exceção por dia, só
                  a série — então editar move todas as ocorrências, e isso
                  fica dito aqui em vez de ser descoberto depois. */}
              {editando ? (
                <div className="space-y-3 rounded-xl border p-3">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5 sm:col-span-3">
                      <Label htmlFor="compromisso-data">Dia</Label>
                      <Input
                        id="compromisso-data"
                        type="date"
                        value={form.data}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, data: e.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="compromisso-inicio">Início</Label>
                      <Input
                        id="compromisso-inicio"
                        type="time"
                        value={form.inicio}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, inicio: e.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="compromisso-fim">Fim</Label>
                      <Input
                        id="compromisso-fim"
                        type="time"
                        value={form.fim}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, fim: e.target.value }))
                        }
                      />
                    </div>
                  </div>

                  {evento.compromisso.recorrencia !== "nenhuma" && (
                    <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
                      Vale deste dia em diante. As ocorrências que já
                      passaram ficam com o horário que tiveram — o histórico
                      não é reescrito.
                    </p>
                  )}

                  <div className="flex gap-2">
                    <Button
                      type="button"
                      className="flex-1"
                      disabled={pending}
                      onClick={() => {
                        if (!form.data) {
                          toast.error("Informe o dia.");
                          return;
                        }
                        if (form.fim <= form.inicio) {
                          toast.error(
                            "O fim precisa ser depois do início.",
                          );
                          return;
                        }
                        executar(
                          () =>
                            remarcar.mutateAsync({
                              compromisso: evento.compromisso,
                              data: form.data,
                              hora_inicio: form.inicio,
                              hora_fim: form.fim,
                              hoje: isoLocal(new Date()),
                            }),
                          evento.compromisso.recorrencia === "nenhuma"
                            ? "Compromisso remarcado"
                            : "Remarcado deste dia em diante",
                        );
                      }}
                    >
                      Salvar
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={pending}
                      onClick={() => setEditando(false)}
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full justify-start"
                  disabled={pending}
                  onClick={() => setEditando(true)}
                >
                  <CalendarClock className="mr-2 h-4 w-4" />
                  Alterar dia ou horário
                </Button>
              )}

              {evento.compromisso.recorrencia !== "nenhuma" && !editando && (
                <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
                  Repete toda semana ou todo mês. Tire só este dia ou exclua a
                  série inteira.
                </p>
              )}
              {evento.compromisso.recorrencia !== "nenhuma" && !editando && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full justify-start"
                  disabled={pending}
                  onClick={() =>
                    executar(
                      () => tirarDia.mutateAsync(evento.compromisso),
                      "Tirado só deste dia",
                    )
                  }
                >
                  <CalendarX2 className="mr-2 h-4 w-4" />
                  {ehBloqueio(evento.compromisso) ? "Liberar só neste dia" : "Tirar só deste dia"}
                </Button>
              )}
              <Button
                type="button"
                variant="destructive"
                className="w-full justify-start"
                disabled={pending}
                onClick={() =>
                  executar(
                    () => excluirCompromisso.mutateAsync(evento.compromisso.id),
                    evento.compromisso.recorrencia === "nenhuma"
                      ? ehBloqueio(evento.compromisso)
                        ? "Horário liberado"
                        : "Compromisso excluído"
                      : "Série de compromissos excluída",
                  )
                }
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {evento.compromisso.recorrencia === "nenhuma"
                  ? ehBloqueio(evento.compromisso)
                    ? "Desbloquear horário"
                    : "Excluir compromisso"
                  : "Excluir toda a série"}
              </Button>
            </>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={fechar}
            disabled={pending}
          >
            Voltar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
