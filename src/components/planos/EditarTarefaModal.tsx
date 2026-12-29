import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RecorrenciaAgendaFields } from "@/components/planos/RecorrenciaAgendaFields";
import { ImpactoEsforcoPicker } from "@/components/actions/ImpactoEsforcoPicker";
import { ResponsavelSelect } from "@/components/shared/ResponsaveisPicker";
import { useUpdateTarefa } from "@/hooks/usePlanos";
import {
  FREQUENCIAS,
  FREQUENCIA_LABEL,
  getFrequencia,
  type Frequencia,
} from "@/lib/execucao";
import type { RecorrenciaMensal } from "@/lib/agenda";
import {
  configuracaoRecorrenciaCompleta,
  diasSemanaisCompletos,
  diasRecorrenciaPersistida,
} from "@/lib/agenda";
import { todayISO, type MembroResumo, type Tarefa } from "@/lib/metas";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tarefa: Tarefa;
  responsaveis: MembroResumo[];
};

type FormState = {
  descricao: string;
  frequencia: Frequencia;
  quantidade: string;
  execucoes: number;
  unidade: string;
  prazo: string;
  dataInicio: string;
  duracao: number | null;
  horario: string;
  dias: number[] | null;
  mensal: RecorrenciaMensal;
  impacto: number;
  esforco: number;
  responsavelId: string;
  primeiroPasso: string;
  versaoMinima: string;
};

const estadoDaTarefa = (tarefa: Tarefa): FormState => {
  const frequencia = getFrequencia(tarefa);
  return {
    descricao: tarefa.descricao,
    frequencia,
    quantidade: String(tarefa.quantidade_planejada ?? 1),
    execucoes: Number(tarefa.execucoes_planejadas ?? 1),
    unidade: tarefa.unidade ?? "",
    prazo:
      frequencia === "unica" ? (tarefa.prazo ?? "") : (tarefa.data_fim ?? ""),
    dataInicio: tarefa.data_inicio ?? todayISO(),
    duracao: tarefa.duracao_minutos ?? null,
    horario: tarefa.horario_preferencial?.slice(0, 5) ?? "",
    dias: diasRecorrenciaPersistida(frequencia, tarefa.dias_semana),
    mensal: {
      recorrencia_mensal: tarefa.recorrencia_mensal ?? "dia_do_mes",
      semana_do_mes: tarefa.semana_do_mes ?? null,
      dia_semana_mensal: tarefa.dia_semana_mensal ?? null,
    },
    impacto: tarefa.impacto ?? 5,
    esforco: tarefa.esforco ?? 5,
    responsavelId: tarefa.responsavel_id ?? "",
    primeiroPasso: tarefa.primeiro_passo ?? "",
    versaoMinima: tarefa.versao_minima ?? "",
  };
};

export function EditarTarefaModal({
  open,
  onOpenChange,
  tarefa,
  responsaveis,
}: Props) {
  const update = useUpdateTarefa();
  const [form, setForm] = useState<FormState>(() => estadoDaTarefa(tarefa));
  const patch = (values: Partial<FormState>) =>
    setForm((current) => ({ ...current, ...values }));

  useEffect(() => {
    if (open) setForm(estadoDaTarefa(tarefa));
  }, [open, tarefa]);

  const alterarFrequencia = (frequencia: Frequencia) => {
    patch({
      frequencia,
      dias: frequencia === "diaria" ? [1, 2, 3, 4, 5] : null,
    });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.descricao.trim())
      return toast.error("Informe a descrição da ação.");
    if (!form.responsavelId)
      return toast.error("Selecione quem executará esta ação.");
    if (
      form.frequencia !== "unica" &&
      !configuracaoRecorrenciaCompleta(
        form.frequencia,
        form.duracao,
        form.horario,
        form.dias,
        form.mensal,
      )
    ) {
      return toast.error("Defina o dia, o horário e a duração da rotina.");
    }
    if (!diasSemanaisCompletos(form.frequencia, form.execucoes, form.dias)) {
      return toast.error(
        `Escolha ${form.execucoes} ${form.execucoes === 1 ? "dia" : "dias"} para esta rotina semanal.`,
      );
    }
    if (
      form.frequencia !== "unica" &&
      form.prazo &&
      form.dataInicio &&
      form.prazo < form.dataInicio
    ) {
      return toast.error(
        "O término da rotina não pode ser anterior ao início.",
      );
    }

    try {
      await update.mutateAsync({
        id: tarefa.id,
        descricao: form.descricao.trim(),
        frequencia: form.frequencia,
        quantidade_planejada: recorrente ? Number(form.quantidade.replace(",", ".")) || 1 : 1,
        execucoes_planejadas: form.execucoes,
        unidade: recorrente ? form.unidade.trim() : "",
        prazo: form.frequencia === "unica" ? form.prazo || null : null,
        data_inicio:
          form.frequencia === "unica" ? null : form.dataInicio || todayISO(),
        data_fim: form.frequencia === "unica" ? null : form.prazo || null,
        duracao_minutos: form.duracao,
        horario_preferencial: form.horario || null,
        dias_semana: form.frequencia !== "unica" ? form.dias : null,
        recorrencia_mensal: form.mensal.recorrencia_mensal ?? "dia_do_mes",
        semana_do_mes: form.mensal.semana_do_mes ?? null,
        dia_semana_mensal: form.mensal.dia_semana_mensal ?? null,
        impacto: form.impacto,
        esforco: form.esforco,
        responsavel_id: form.responsavelId,
        primeiro_passo: form.primeiroPasso.trim() || null,
        versao_minima: form.versaoMinima.trim() || null,
      });
      toast.success("Ação atualizada e agenda recalculada");
      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Erro ao atualizar a ação",
      );
    }
  };

  const recorrente = form.frequencia !== "unica";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[560px] [font-family:Manrope,system-ui,sans-serif] [--ring:22_24%_39%] [&_label]:text-[12px] [&_input:not([type=range])]:text-[12px] [&_button[role=combobox]]:text-[12px] sm:[&_input]:h-9 sm:[&_button[role=combobox]]:h-9">
        <DialogHeader>
          <DialogTitle>Editar ação</DialogTitle>
          <DialogDescription>
            Ajuste a rotina sem perder o histórico do que já foi realizado.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor={`editar-acao-${tarefa.id}`}>Descrição *</Label>
            <Input
              id={`editar-acao-${tarefa.id}`}
              value={form.descricao}
              onChange={(event) => patch({ descricao: event.target.value })}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label>Responsável pela execução *</Label>
            <ResponsavelSelect
              membros={responsaveis}
              value={form.responsavelId}
              onChange={(responsavelId) => patch({ responsavelId })}
            />
            <p className="text-xs text-muted-foreground">
              O progresso desta ação será creditado a essa pessoa.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Frequência</Label>
              <Select
                value={form.frequencia}
                onValueChange={(value) =>
                  alterarFrequencia(value as Frequencia)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FREQUENCIAS.map((frequencia) => (
                    <SelectItem key={frequencia} value={frequencia}>
                      {FREQUENCIA_LABEL[frequencia]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {/* Única não tem quantidade: ou foi feita, ou não foi. O campo só
                    abria espaço para digitar algo errado na unidade ao lado —
                    foi assim que "0 de 1" virou "0 de 11". */}
            {recorrente && (
              <div className="space-y-1.5">
                <Label>Quantidade planejada</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.quantidade}
                  onChange={(event) => patch({ quantidade: event.target.value })}
                />
              </div>
            )}
          </div>

          {recorrente && (
            <div className="space-y-1.5">
              <Label>Unidade de acompanhamento</Label>
              <Input
                value={form.unidade}
                onChange={(event) => patch({ unidade: event.target.value })}
                placeholder="Ex.: pessoas prospectadas, Reels, reuniões"
              />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {recorrente && (
              <div className="space-y-1.5">
                <Label>Início da rotina</Label>
                <Input
                  type="date"
                  value={form.dataInicio}
                  onChange={(event) =>
                    patch({ dataInicio: event.target.value })
                  }
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label>
                {recorrente
                  ? "Rotina ativa até (opcional)"
                  : "Prazo (opcional)"}
              </Label>
              <Input
                type="date"
                value={form.prazo}
                min={recorrente ? form.dataInicio : undefined}
                onChange={(event) => patch({ prazo: event.target.value })}
              />
            </div>
          </div>

          <RecorrenciaAgendaFields
            frequencia={form.frequencia}
            execucoes={form.execucoes}
            duracao={form.duracao}
            horario={form.horario}
            dias={form.dias}
            onDuracaoChange={(duracao) => patch({ duracao })}
            onExecucoesChange={(execucoes) => patch({ execucoes })}
            onHorarioChange={(horario) => patch({ horario })}
            onDiasChange={(dias) => patch({ dias })}
            mensal={form.mensal}
            onMensalChange={(mensal) => patch({ mensal })}
          />

          <div className="space-y-1.5">
            <Label htmlFor={`primeiro-passo-${tarefa.id}`}>
              Primeiro passo (2 min) · opcional
            </Label>
            <Input
              id={`primeiro-passo-${tarefa.id}`}
              value={form.primeiroPasso}
              maxLength={140}
              onChange={(event) =>
                patch({ primeiroPasso: event.target.value })
              }
              placeholder="Ex.: Abrir a planilha de leads da semana"
            />
            <p className="text-xs text-muted-foreground">
              A menor ação concreta que destrava o resto. Aparece na tela Hoje
              quando você clicar em "Começar".
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`versao-minima-${tarefa.id}`}>
              Versão mínima aceitável · opcional
            </Label>
            <Input
              id={`versao-minima-${tarefa.id}`}
              value={form.versaoMinima}
              maxLength={140}
              onChange={(event) =>
                patch({ versaoMinima: event.target.value })
              }
              placeholder="Ex.: 3 mensagens enviadas, mesmo sem resposta"
            />
            <p className="text-xs text-muted-foreground">
              O que já conta como entregue, para não travar buscando perfeição.
            </p>
          </div>

          <ImpactoEsforcoPicker
            impacto={form.impacto}
            esforco={form.esforco}
            onImpactoChange={(impacto) => patch({ impacto })}
            onEsforcoChange={(esforco) => patch({ esforco })}
          />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={update.isPending}>
              {update.isPending ? "Salvando…" : "Salvar alterações"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
