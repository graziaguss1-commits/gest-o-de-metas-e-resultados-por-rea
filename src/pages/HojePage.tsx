import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Briefcase,
  CalendarCheck,
  Check,
  CheckCircle2,
  CircleSlash,
  Circle,
  ClipboardList,
  Dumbbell,
  GraduationCap,
  Heart,
  Loader2,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Pause,
  Play,
  Search,
  Sparkles,
  Star,
  Stethoscope,
  Sun,
  Target,
  Users,
  Utensils,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PendenciasDeOntem } from "@/components/hoje/PendenciasDeOntem";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAgendaPeriodo, type BlocoAgendaDia } from "@/hooks/useAgendaDoDia";
import {
  useAlternarCronometroAgendamento,
  useFinalizarCronometroAgendamento,
  useReagendarTarefa,
} from "@/hooks/useAgendamentos";
import { useMigrarPlanejamentoLocal, usePlanejamentoSemanal } from "@/hooks/usePlanejamentoSemanal";
import { useLinhasCoach } from "@/hooks/useLinhasCoach";
import { useMotivosBloco, useRegistrarMotivo } from "@/hooks/useMotivosBloco";
import { useDefinirPrioridadeDia, usePrioridadesDia } from "@/hooks/usePrioridadeDia";
import { chaveArea } from "@/lib/coresArea";
import { chaveMotivo, exigeTexto, MOTIVO_LABEL, MOTIVOS, naoExecutado, referenciaBloco, type MotivoId } from "@/lib/motivos";
import { useScheduleAction, useToggleAction } from "@/hooks/useActions";
import {
  chaveDaOcorrencia,
  useConcluirOcorrencia,
} from "@/hooks/useCompromissos";
import {
  usePlanos,
  useDesfazerExecucao,
  useRegistrarExecucao,
  useToggleTarefa,
} from "@/hooks/usePlanos";
import {
  formatCronometro,
  horarioEmMinutos,
  minutosReaisDoCronometro,
  segundosDoCronometro,
} from "@/lib/agenda";
import { getFrequencia, quantidadePorExecucao } from "@/lib/execucao";
import { agruparFila, rotuloCurtoJanela } from "@/lib/filaBloco";
import {
  cumprimentoAgenda,
  escolherPrioridadeDoDia,
  isoLocal,
  segundaDaSemana,
} from "@/lib/hoje";

const TIMER_LOCAL = (id: string) => `hoje-timer-${id}`;
/**
 * Dia em que ela ja viu a janela de pendencias.
 *
 * Fica no navegador de proposito: e uma conveniencia de leitura, nao um dado
 * do negocio. Se abrir no celular depois de ter fechado no computador, a
 * janela aparece de novo — e isso e melhor do que gravar no banco um estado
 * que nao muda nada do que o sistema sabe sobre o dia dela.
 */
const PENDENCIAS_VISTAS = "hoje-pendencias-vistas";

const COR_AREA_HOJE: Record<string, { cor: string; fundo: string }> = {
  clinica: { cor: "#2F6690", fundo: "rgba(47,102,144,.12)" },
  mentoria: { cor: "#8A6A00", fundo: "rgba(138,106,0,.12)" },
  saude: { cor: "#3D7A4C", fundo: "rgba(61,122,76,.12)" },
  emocional: { cor: "#8A4D74", fundo: "rgba(138,77,116,.12)" },
  intelectual: { cor: "#2F6690", fundo: "rgba(47,102,144,.12)" },
  marketing: { cor: "#8A6A00", fundo: "rgba(138,106,0,.12)" },
  relacionamento: { cor: "#8A4D74", fundo: "rgba(138,77,116,.12)" },
  financas: { cor: "#237557", fundo: "rgba(35,117,87,.12)" },
};

const corAreaHoje = (area?: string | null) =>
  COR_AREA_HOJE[chaveArea(area)] ?? { cor: "#76574A", fundo: "rgba(122,92,77,.13)" };

const duracaoMin = (bloco: BlocoAgendaDia) =>
  Math.max(0, horarioEmMinutos(bloco.fim) - horarioEmMinutos(bloco.inicio));

const formatarDuracao = (minutos: number) => {
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return resto ? `${horas}h${String(resto).padStart(2, "0")}` : `${horas}h`;
};

function iconeDoBloco(bloco: BlocoAgendaDia) {
  const titulo = bloco.titulo.toLowerCase();
  const area = chaveArea(bloco.area);
  if (titulo.includes("trein")) return Dumbbell;
  if (titulo.includes("ritual da noite") || titulo.includes("noite")) return Moon;
  if (titulo.includes("ritual") || titulo.includes("gratidão") || titulo.includes("mural")) return Sun;
  if (titulo.includes("reel") || titulo.includes("vídeo") || titulo.includes("video") || titulo.includes("story") || titulo.includes("stories")) return Play;
  if (titulo.includes("almoço") || titulo.includes("almoco") || titulo.includes("jantar")) return Utensils;
  if (titulo.includes("whatsapp") || titulo.includes("mensagem")) return MessageCircle;
  if (titulo.includes("equipe") || titulo.includes("reunião") || titulo.includes("reuniao")) return Users;
  if (titulo.includes("processo") || titulo.includes("pendência") || titulo.includes("pendencia")) return ClipboardList;
  if (titulo.includes("prospec") || titulo.includes("conversa") || titulo.includes("lead")) return Search;
  if (titulo.includes("abraço") || titulo.includes("abraco")) return Heart;
  if (area === "saude") return Dumbbell;
  if (area === "emocional") return Sparkles;
  if (area === "intelectual" || area === "mentoria") return GraduationCap;
  if (area === "relacionamento") return Heart;
  if (area === "financas") return Wallet;
  if (area === "clinica") return Stethoscope;
  if (bloco.tipo === "google" || bloco.tipo === "compromisso") return CalendarCheck;
  return Briefcase;
}

function useAgora(intervaloMs = 1000) {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setAgora(new Date()), intervaloMs);
    return () => window.clearInterval(t);
  }, [intervaloMs]);
  return agora;
}

export default function HojePage() {
  const agora = useAgora();
  const hojeISO = isoLocal(agora);
  const segunda = useMemo(() => segundaDaSemana(new Date(`${hojeISO}T12:00:00`)), [hojeISO]);
  const segundaISO = isoLocal(segunda);
  const domingoISO = isoLocal(new Date(segunda.getFullYear(), segunda.getMonth(), segunda.getDate() + 6));

  const { blocos, isLoading } = useAgendaPeriodo(segundaISO, domingoISO);
  const { data: planos = [] } = usePlanos({ incluirArquivadas: true });
  useMigrarPlanejamentoLocal();
  const { data: planejamento } = usePlanejamentoSemanal(segundaISO);
  const { data: prioridadesDaSemana } = usePrioridadesDia(segundaISO, domingoISO);
  const definirPrioridade = useDefinirPrioridadeDia();
  const prioridadeHoje = prioridadesDaSemana?.get(hojeISO) ?? null;

  // Tudo que ocupa o dia, inclusive os horários vindos do Google: a grade
  // precisa mostrá-los, senão um compromisso de fora some da tela.
  const blocosDoDia = useMemo(
    () => blocos.filter((b) => b.data === hojeISO),
    [blocos, hojeISO],
  );
  // Só os blocos próprios entram em métrica, prioridade e motivo.
  const blocosHoje = useMemo(
    () => blocosDoDia.filter((b) => b.tipo !== "google"),
    [blocosDoDia],
  );
  const ocupadosGoogle = blocosDoDia.length - blocosHoje.length;
  // Calendario por horario: a coluna de horas e a linha ficam no fundo,
  // cada grupo vira um card sobre a grade, sem cobrir os vizinhos.
  const gruposDoDia = useMemo(() => agruparFila(blocosDoDia), [blocosDoDia]);
  /** Legenda: só as áreas que têm bloco hoje, na ordem em que aparecem. */
  const areasDoDia = useMemo(() => {
    const vistas = new Map<string, string>();
    blocosHoje.forEach((b) => {
      if (b.area && !vistas.has(b.area)) vistas.set(b.area, corAreaHoje(b.area).cor);
    });
    return [...vistas].map(([area, cor]) => ({ area, cor }));
  }, [blocosHoje]);
  const progressoDia = useMemo(() => {
    const total = blocosHoje.length;
    const feitos = blocosHoje.filter((b) => b.concluido).length;
    const minutos = blocosHoje.reduce((soma, b) => soma + duracaoMin(b), 0);
    const faltam = blocosHoje
      .filter((b) => !b.concluido)
      .reduce((soma, b) => soma + duracaoMin(b), 0);
    return {
      total,
      feitos,
      pct: total ? Math.round((feitos / total) * 100) : 0,
      minutos,
      faltam,
    };
  }, [blocosHoje]);
  const tempoPorArea = useMemo(() => {
    const porArea = new Map<string, number>();
    blocosHoje.forEach((b) => {
      const area = b.area || "Sem área";
      porArea.set(area, (porArea.get(area) ?? 0) + duracaoMin(b));
    });
    const maior = Math.max(1, ...porArea.values());
    return [...porArea.entries()]
      .map(([area, minutos]) => ({ area, minutos, largura: Math.round((minutos / maior) * 100) }))
      .sort((a, b) => b.minutos - a.minutos);
  }, [blocosHoje]);
  const linhasCalendario = useMemo(() => {
    type Linha =
      | { tipo: "grupo"; inicio: string; grupo: (typeof gruposDoDia)[number] }
      | { tipo: "livre"; inicio: string; minutos: number };
    const linhas: Linha[] = [];
    let cursor: number | null = null;
    gruposDoDia.forEach((grupo) => {
      const inicioMin = horarioEmMinutos(grupo.inicio);
      const fimMin = horarioEmMinutos(grupo.fimJanela);
      if (cursor != null && inicioMin - cursor >= 10) {
        const inicioLivre = `${String(Math.floor(cursor / 60)).padStart(2, "0")}:${String(cursor % 60).padStart(2, "0")}`;
        linhas.push({ tipo: "livre", inicio: inicioLivre, minutos: inicioMin - cursor });
      }
      linhas.push({ tipo: "grupo", inicio: grupo.inicio, grupo });
      cursor = Math.max(cursor ?? fimMin, fimMin);
    });
    return linhas;
  }, [gruposDoDia]);
  const metrica = cumprimentoAgenda(blocos, agora);
  const blocosPerdidos = blocosHoje.filter((b) => naoExecutado(b, agora));
  const { data: motivos } = useMotivosBloco(hojeISO, hojeISO);
  const { data: linhasCoach } = useLinhasCoach(hojeISO);

  // Ontem tem consulta propria porque na segunda-feira ele cai fora da
  // semana carregada acima.
  const ontemISO = useMemo(
    () => isoLocal(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 1)),
    [agora],
  );
  const { blocos: blocosOntem } = useAgendaPeriodo(ontemISO, ontemISO);
  const { data: motivosOntem } = useMotivosBloco(ontemISO, ontemISO);
  const [pendenciasFechadas, setPendenciasFechadas] = useState(
    () => localStorage.getItem(PENDENCIAS_VISTAS) === isoLocal(new Date()),
  );

  /** Bloco de ontem que passou sem ela dizer se fez ou por que nao fez. */
  const pendenciasDeOntem = useMemo(() => {
    if (!motivosOntem) return [];
    return blocosOntem.filter((b) => {
      const ref = referenciaBloco(b);
      if (!ref || b.concluido) return false;
      return !motivosOntem.get(chaveMotivo(ref, b.data));
    });
  }, [blocosOntem, motivosOntem]);

  const fecharPendencias = () => {
    localStorage.setItem(PENDENCIAS_VISTAS, isoLocal(new Date()));
    setPendenciasFechadas(true);
  };
  const semMotivo = blocosPerdidos.filter((b) => {
    const ref = referenciaBloco(b);
    return !ref || !motivos?.get(chaveMotivo(ref, b.data));
  }).length;
  const registrarMotivo = useRegistrarMotivo();
  const [obs, setObs] = useState<Record<string, string>>({});
  const [obsAberta, setObsAberta] = useState<string | null>(null);
  const [outroAberto, setOutroAberto] = useState<string | null>(null);
  const [blocoAberto, setBlocoAberto] = useState<string | null>(null);
  const escolherMotivo = (bloco: BlocoAgendaDia, motivo: MotivoId) => {
    const referencia = referenciaBloco(bloco);
    if (!referencia) return;
    const observacao = obs[bloco.id]?.trim();
    // "Outro" sem texto não explica nada, e o banco rejeita.
    if (exigeTexto(motivo) && !observacao) {
      toast.error("Escreva o motivo para salvar como Outro.");
      return;
    }
    registrarMotivo.mutate(
      { referencia, data: bloco.data, motivo, observacao },
      {
        onSuccess: () => {
          toast.success(`Motivo registrado: ${MOTIVO_LABEL[motivo]}.`);
          setOutroAberto(null);
          setObsAberta(null);
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "Não foi possível registrar o motivo."),
      },
    );
  };
  /**
   * Registra o motivo com a observacao vinda de fora.
   *
   * A versao da aba Hoje le o texto do campo daquele bloco; a janela de
   * pendencias tem o campo dela. Mesma gravacao, origem do texto diferente.
   */
  const registrarMotivoDireto = async (
    bloco: BlocoAgendaDia,
    motivo: MotivoId,
    observacao?: string,
  ) => {
    const referencia = referenciaBloco(bloco);
    if (!referencia) return;
    try {
      await registrarMotivo.mutateAsync({ referencia, data: bloco.data, motivo, observacao });
      toast.success(`Motivo registrado: ${MOTIVO_LABEL[motivo]}.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível registrar o motivo.");
    }
  };

  const prioridade = escolherPrioridadeDoDia(blocosHoje, prioridadeHoje, agora);

  /**
   * Marca ou desmarca a prioridade do dia. Clicar na que já é prioridade
   * tira a marcação: escolher errado não pode ser definitivo.
   */
  const alternarPrioridade = (bloco: BlocoAgendaDia) => {
    const ref = referenciaBloco(bloco);
    if (!ref) return;
    const virandoPrioridade = prioridadeHoje !== ref;
    definirPrioridade.mutate(
      { data: hojeISO, referencia: virandoPrioridade ? ref : null },
      {
        onSuccess: () =>
          toast.success(virandoPrioridade ? "Prioridade do dia definida" : "Prioridade do dia removida"),
        onError: (e) =>
          toast.error(e instanceof Error ? e.message : "Não foi possível salvar a prioridade."),
      },
    );
  };

  /** Tarefas do dia que podem virar prioridade, uma opção por referência. */
  const opcoesPrioridade = useMemo(() => {
    const vistas = new Map<string, BlocoAgendaDia>();
    blocosHoje.forEach((bloco) => {
      const ref = referenciaBloco(bloco);
      if (ref && !vistas.has(ref)) vistas.set(ref, bloco);
    });
    return [...vistas.entries()]
      .map(([referencia, bloco]) => ({ referencia, bloco }))
      .sort((a, b) => a.bloco.inicio.localeCompare(b.bloco.inicio));
  }, [blocosHoje]);

  const escolherPrioridadeNoSeletor = (referencia: string) => {
    definirPrioridade.mutate(
      { data: hojeISO, referencia: referencia || null },
      {
        onSuccess: () =>
          toast.success(
            referencia
              ? "Prioridade do dia definida"
              : "Prioridade do dia removida",
          ),
        onError: (e) =>
          toast.error(
            e instanceof Error
              ? e.message
              : "Não foi possível salvar a prioridade.",
          ),
      },
    );
  };

  const taskById = useMemo(() => {
    const mapa = new Map<string, (typeof planos)[number]["tarefas"][number]>();
    planos.forEach((p) => p.tarefas.forEach((t) => mapa.set(t.id, t)));
    return mapa;
  }, [planos]);

  const alternarCronometro = useAlternarCronometroAgendamento();
  const finalizarCronometro = useFinalizarCronometroAgendamento();
  const registrarExecucao = useRegistrarExecucao();
  const desfazerExecucao = useDesfazerExecucao();
  const toggleTarefa = useToggleTarefa();
  const toggleAction = useToggleAction();
  const concluirOcorrencia = useConcluirOcorrencia();
  const reagendarTarefa = useReagendarTarefa();
  const remarcarAvulsa = useScheduleAction();
  const [concluindoId, setConcluindoId] = useState<string | null>(null);
  const [remarcando, setRemarcando] = useState<{ id: string; data: string; hora: string } | null>(null);
  const [timersLocais, setTimersLocais] = useState<Record<string, number>>({});
  const amanhaISO = isoLocal(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1));

  const inicioLocal = (id: string) => {
    if (timersLocais[id]) return timersLocais[id];
    const salvo = Number(localStorage.getItem(TIMER_LOCAL(id)));
    return Number.isFinite(salvo) && salvo > 0 ? salvo : null;
  };

  const marcarFeito = async (bloco: BlocoAgendaDia) => {
    setConcluindoId(bloco.id);
    try {
      if (bloco.tipo === "plano" && bloco.agendamento) {
        const tarefa = bloco.tarefaId ? taskById.get(bloco.tarefaId) : undefined;
        if (bloco.concluido) {
          await desfazerExecucao.mutateAsync({
            tarefaId: bloco.agendamento.tarefa_id,
            agendamentoId: bloco.agendamento.id,
          });
          if (tarefa && getFrequencia(tarefa) === "unica" && tarefa.concluida) {
            await toggleTarefa.mutateAsync({ id: tarefa.id, concluida: false });
          }
          toast.success("Bloco desmarcado.");
          return;
        }
        if (!tarefa) throw new Error("Ação do plano não encontrada.");
        const segundos = segundosDoCronometro(bloco.agendamento);
        if (bloco.agendamento.cronometro_iniciado_em || segundos > 0) {
          await finalizarCronometro.mutateAsync({ id: bloco.agendamento.id, segundos });
        }
        await registrarExecucao.mutateAsync({
          tarefaId: tarefa.id,
          agendamentoId: bloco.agendamento.id,
          quantidade: quantidadePorExecucao(tarefa),
          data: bloco.data,
          tempoRealMinutos: minutosReaisDoCronometro(segundos),
        });
        if (getFrequencia(tarefa) === "unica" && !tarefa.concluida) {
          await toggleTarefa.mutateAsync({ id: tarefa.id, concluida: true });
        }
      } else if (bloco.tipo === "avulsa") {
        await toggleAction.mutateAsync({ id: bloco.origemId, concluida: !bloco.concluido });
      } else if (bloco.tipo === "compromisso") {
        await concluirOcorrencia.mutateAsync({
          compromisso: chaveDaOcorrencia(bloco.origemId, bloco.data),
          concluido: !bloco.concluido,
        });
      }
      localStorage.removeItem(TIMER_LOCAL(bloco.id));
      toast.success(bloco.concluido ? "Bloco desmarcado." : "Bloco marcado como feito.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível atualizar o bloco.");
    } finally {
      setConcluindoId(null);
    }
  };

  /**
   * Tarefa única precisa ser refeita; rotina volta sozinha no próximo dia.
   * Compromisso fica de fora: o bloco não carrega a recorrência, e remarcar
   * um compromisso recorrente moveria a série inteira.
   */
  const ehTarefaUnica = (bloco: BlocoAgendaDia) => {
    if (bloco.tipo === "avulsa") return true;
    if (bloco.tipo !== "plano" || !bloco.tarefaId) return false;
    const tarefa = taskById.get(bloco.tarefaId);
    return tarefa ? getFrequencia(tarefa) === "unica" : false;
  };

  const confirmarRemarcacao = async (bloco: BlocoAgendaDia) => {
    if (!remarcando || remarcando.id !== bloco.id) return;
    const duracao = Math.max(
      5,
      horarioEmMinutos(bloco.fim) - horarioEmMinutos(bloco.inicio),
    );
    const entrada = {
      id: bloco.origemId,
      data: remarcando.data,
      horaInicio: remarcando.hora,
      duracaoMinutos: duracao,
    };
    try {
      if (bloco.tipo === "plano") await reagendarTarefa.mutateAsync(entrada);
      else await remarcarAvulsa.mutateAsync(entrada);
      toast.success("Bloco remarcado.");
      setRemarcando(null);
      setBlocoAberto(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível remarcar.");
    }
  };

  const alternarTimer = (bloco: BlocoAgendaDia) => {
    if (bloco.tipo === "plano" && bloco.agendamento) {
      alternarCronometro.mutate(bloco.agendamento, {
        onError: (e) => toast.error(e instanceof Error ? e.message : "Não foi possível iniciar."),
      });
      return;
    }
    const atual = inicioLocal(bloco.id);
    if (atual) {
      localStorage.removeItem(TIMER_LOCAL(bloco.id));
      setTimersLocais(({ [bloco.id]: _, ...resto }) => resto);
    } else {
      const inicio = Date.now();
      localStorage.setItem(TIMER_LOCAL(bloco.id), String(inicio));
      setTimersLocais((t) => ({ ...t, [bloco.id]: inicio }));
    }
  };


  /** Detalhe aberto de um bloco: primeiro passo, motivo e acoes. */
  const renderDetalhe = (bloco: BlocoAgendaDia) => {
    const ref = referenciaBloco(bloco);
    const motivo = ref ? motivos?.get(chaveMotivo(ref, bloco.data)) : undefined;
    const doCoach = ref ? linhasCoach?.get(ref) : undefined;
    const tarefaDoBloco = bloco.tarefaId ? taskById.get(bloco.tarefaId) : undefined;
    const primeiroPasso =
      tarefaDoBloco?.primeiro_passo?.trim() || doCoach?.primeiroPasso?.trim() || "";
    const versaoMinima =
      tarefaDoBloco?.versao_minima?.trim() || doCoach?.versaoMinima?.trim() || "";
    const perdido = naoExecutado(bloco, agora);
    const ehTop = Boolean(ref) && ref === prioridadeHoje;
    const bloqueado = bloco.tipo === "plano" && bloco.concluido;
    const inicio = inicioLocal(bloco.id);
    const segundos = bloco.agendamento
      ? segundosDoCronometro(bloco.agendamento, agora.getTime())
      : inicio
        ? Math.floor((agora.getTime() - inicio) / 1000)
        : 0;
    const timerAtivo = bloco.agendamento
      ? Boolean(bloco.agendamento.cronometro_iniciado_em)
      : Boolean(inicio);
    return (
      <div className="px-3 pb-3">
        {(primeiroPasso || versaoMinima || doCoach?.frase) && (
          <div className="mt-2 space-y-1 border-t pt-2 text-[11px] leading-snug">
            {primeiroPasso && (
              <div>
                <span className="font-semibold">1️⃣ Primeiro passo:</span>{" "}
                {primeiroPasso}
              </div>
            )}
            {versaoMinima && (
              <div>
                <span className="font-semibold">📉 Mínimo:</span> {versaoMinima}
              </div>
            )}
            {doCoach?.frase && <div>💭 {doCoach.frase}</div>}
          </div>
        )}

        {motivo && (
          <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
            <CheckCircle2 className="h-3.5 w-3.5" />{MOTIVO_LABEL[motivo]}
          </span>
        )}

        {perdido && !motivo && (
          <div className="mt-2 space-y-2">
            <p className="text-[11px] text-muted-foreground">O horário passou. O que aconteceu?</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {MOTIVOS.map((m) => (
                <Button
                  key={m.id}
                  size="sm"
                  variant={exigeTexto(m.id) && outroAberto === bloco.id ? "default" : "outline"}
                  className="h-7 px-2.5 text-[11px]"
                  disabled={registrarMotivo.isPending}
                  onClick={() =>
                    exigeTexto(m.id)
                      ? (setOutroAberto(bloco.id), setObsAberta(bloco.id))
                      : escolherMotivo(bloco, m.id)
                  }
                >
                  {m.label}
                </Button>
              ))}
            </div>
            {obsAberta === bloco.id || outroAberto === bloco.id ? (
              <div className="space-y-1.5">
                <input
                  autoFocus
                  maxLength={500}
                  placeholder={outroAberto === bloco.id ? "Qual foi o motivo" : "Observação (opcional)"}
                  value={obs[bloco.id] ?? ""}
                  onChange={(e) => setObs((o) => ({ ...o, [bloco.id]: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && outroAberto === bloco.id) escolherMotivo(bloco, "outro");
                  }}
                  className="h-7 w-full rounded-md border bg-background px-2 text-[11px]"
                />
                {outroAberto === bloco.id && (
                  <Button
                    size="sm"
                    className="hoje-primary h-9 rounded-[10px] px-3 text-[11px]"
                    disabled={!obs[bloco.id]?.trim() || registrarMotivo.isPending}
                    onClick={() => escolherMotivo(bloco, "outro")}
                  >
                    Salvar motivo
                  </Button>
                )}
              </div>
            ) : (
              <button type="button" className="text-[11px] text-muted-foreground underline-offset-2 hover:underline" onClick={() => setObsAberta(bloco.id)}>+ observação</button>
            )}
          </div>
        )}

        {/* Bloco concluído com o relógio correndo é estado
            inconsistente, mas acontecia — e aqui todos os
            botões sumiam, deixando um cronômetro que ninguém
            parava. Estado que pode existir precisa ter saída. */}
        {bloqueado && timerAtivo && (
          <div className="mt-2">
            <Button
              size="sm"
              variant="outline"
              className="hoje-primary h-9 gap-1.5 rounded-[10px] px-3 text-[11px]"
              disabled={alternarCronometro.isPending}
              onClick={() => alternarTimer(bloco)}
            >
              <Pause className="h-3.5 w-3.5" />
              Parar cronômetro
            </Button>
            <p className="mt-1 text-[10px] text-muted-foreground">
              Esta tarefa já está concluída, mas o cronômetro
              ficou correndo. Pare para o tempo não seguir
              contando.
            </p>
          </div>
        )}

        {!bloqueado && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              className="hoje-primary h-9 gap-1.5 rounded-[10px] px-3 text-[11px]"
              disabled={alternarCronometro.isPending}
              onClick={() => alternarTimer(bloco)}
            >
              {timerAtivo ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {timerAtivo ? "Pausar" : segundos > 0 ? "Continuar" : "Iniciar"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 gap-1.5 px-2.5 text-[11px]"
              disabled={concluindoId === bloco.id}
              onClick={() => marcarFeito(bloco)}
            >
              {concluindoId === bloco.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Circle className="h-3.5 w-3.5" />}
              {bloco.concluido ? "Desmarcar" : perdido ? "Fiz depois" : "Concluir"}
            </Button>
            {ref && (
              <Button
                size="sm"
                variant={ehTop ? "default" : "outline"}
                className="h-7 gap-1.5 px-2.5 text-[11px]"
                disabled={definirPrioridade.isPending}
                onClick={() => alternarPrioridade(bloco)}
              >
                <Star className={`h-3.5 w-3.5 ${ehTop ? "fill-current" : ""}`} />
                {ehTop ? "É a prioridade" : "Prioridade do dia"}
              </Button>
            )}
          </div>
        )}

        {perdido && !bloco.concluido && (
          <div className="mt-2 border-t pt-2">
            {!ehTarefaUnica(bloco) ? (
              <p className="text-[11px] text-muted-foreground">
                Rotina: volta sozinha no próximo dia. Segue como não cumprida no gráfico e no % da meta.
              </p>
            ) : remarcando?.id === bloco.id ? (
              <div className="space-y-1.5">
                <p className="text-[11px] text-muted-foreground">Tarefa única: continua pendente até ser feita.</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="date"
                    min={hojeISO}
                    value={remarcando.data}
                    onChange={(e) => setRemarcando((r) => (r ? { ...r, data: e.target.value } : r))}
                    className="h-7 rounded-md border bg-background px-2 text-[11px]"
                  />
                  <input
                    type="time"
                    value={remarcando.hora}
                    onChange={(e) => setRemarcando((r) => (r ? { ...r, hora: e.target.value } : r))}
                    className="h-7 rounded-md border bg-background px-2 text-[11px]"
                  />
                  <Button
                    size="sm"
                    className="h-7 px-2.5 text-[11px]"
                    disabled={!remarcando.data || !remarcando.hora || reagendarTarefa.isPending || remarcarAvulsa.isPending}
                    onClick={() => confirmarRemarcacao(bloco)}
                  >
                    Confirmar
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => setRemarcando(null)}>
                    Cancelar
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[11px] text-muted-foreground">Tarefa única: continua pendente até ser feita.</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1.5 px-2.5 text-[11px]"
                  onClick={() => setRemarcando({ id: bloco.id, data: amanhaISO, hora: bloco.inicio })}
                >
                  <CalendarCheck className="h-3.5 w-3.5" />Remarcar
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const estadoTimer = (bloco: BlocoAgendaDia) => {
    const inicio = inicioLocal(bloco.id);
    return {
      ativo: bloco.agendamento
        ? Boolean(bloco.agendamento.cronometro_iniciado_em)
        : Boolean(inicio),
      segundos: bloco.agendamento
        ? segundosDoCronometro(bloco.agendamento, agora.getTime())
        : inicio
          ? Math.floor((agora.getTime() - inicio) / 1000)
          : 0,
    };
  };

  const acoesDiscretas = (bloco: BlocoAgendaDia) => {
    const timer = estadoTimer(bloco);
    const aberto = blocoAberto === bloco.id;
    return (
      <div className="hidden shrink-0 items-center min-[480px]:flex">
        {timer.ativo && (
          <span className="hoje-mono pr-1 text-[11px] font-bold text-[#76574A]">
            {formatCronometro(timer.segundos)}
          </span>
        )}
        {bloco.tipo !== "google" && (
          <Button
            size="sm"
            variant="ghost"
            className="h-11 w-9 rounded-full p-0 text-[#66666D] hover:bg-[#F7ECE5] hover:text-[#76574A]"
            aria-label={timer.ativo ? `Pausar ${bloco.titulo}` : `Iniciar ${bloco.titulo}`}
            disabled={alternarCronometro.isPending || bloco.concluido}
            onClick={() => alternarTimer(bloco)}
          >
            {timer.ativo ? <Pause className="h-4 w-4" strokeWidth={1.7} /> : <Play className="h-4 w-4" strokeWidth={1.7} />}
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          className="h-11 w-9 rounded-full p-0 text-[#66666D] hover:bg-[#F7ECE5] hover:text-[#76574A]"
          aria-label={`Abrir opções de ${bloco.titulo}`}
          aria-expanded={aberto}
          onClick={() => setBlocoAberto(aberto ? null : bloco.id)}
        >
          <MoreHorizontal className="h-4 w-4" strokeWidth={1.7} />
        </Button>
      </div>
    );
  };

  const botaoConcluir = (bloco: BlocoAgendaDia) => (
    <button
      type="button"
      aria-label={bloco.concluido ? `Desmarcar ${bloco.titulo}` : `Concluir ${bloco.titulo}`}
      disabled={concluindoId === bloco.id || bloco.tipo === "google"}
      onClick={() => marcarFeito(bloco)}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border text-white transition disabled:cursor-default ${
        bloco.concluido
          ? "border-[#8B6B5B] bg-[#8B6B5B]"
          : "border-[rgba(20,20,24,0.3)] bg-transparent hover:border-[#7A5C4D] hover:bg-[#F7ECE5]"
      }`}
    >
      {concluindoId === bloco.id ? (
        <Loader2 className="h-4 w-4 animate-spin text-[#76574A]" />
      ) : bloco.concluido ? (
        <Check className="h-5 w-5" strokeWidth={2} />
      ) : null}
    </button>
  );

  const metaDoBloco = (bloco: BlocoAgendaDia) => {
    const ref = referenciaBloco(bloco);
    const ehTop = Boolean(ref) && ref === prioridadeHoje;
    const cor = corAreaHoje(bloco.area).cor;
    return (
      <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#66666D]">
        <span className="hoje-mono">
          {bloco.inicio} às {bloco.fim} · {formatarDuracao(duracaoMin(bloco))}
        </span>
        {bloco.area && <span style={{ color: cor }}>{bloco.area}</span>}
        {ehTop && (
          <span className="inline-flex items-center gap-1 font-semibold text-[#76574A]">
            <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            prioridade do dia
          </span>
        )}
        {bloco.tipo === "google" && <span>{bloco.detalhe}</span>}
      </span>
    );
  };

  const renderCardUnico = (bloco: BlocoAgendaDia, emAndamento: boolean) => {
    const Icone = iconeDoBloco(bloco);
    const cor = corAreaHoje(bloco.area);
    const aberto = blocoAberto === bloco.id;
    const ref = referenciaBloco(bloco);
    const ehTop = Boolean(ref) && ref === prioridadeHoje;
    return (
      <article
        className={`hoje-card overflow-hidden ${emAndamento || ehTop ? "hoje-card-agora" : ""} ${bloco.concluido ? "bg-white/55" : "bg-white"}`}
      >
        <div className="flex items-center gap-3 px-3 py-3.5 sm:gap-4 sm:px-[18px]">
          <span
            aria-hidden="true"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px]"
            style={{ color: cor.cor, background: cor.fundo }}
          >
            <Icone className="h-[22px] w-[22px]" strokeWidth={1.7} />
          </span>
          <button
            type="button"
            className="min-w-0 flex-1 text-left"
            aria-expanded={aberto}
            onClick={() => setBlocoAberto(aberto ? null : bloco.id)}
          >
            <span className={`block text-[13px] font-bold leading-snug ${bloco.concluido ? "text-[#66666D] line-through" : "text-[#1C1C1E]"}`}>
              {bloco.titulo}
            </span>
            {metaDoBloco(bloco)}
          </button>
          {emAndamento && !bloco.concluido && (
            <span className="hoje-mono hidden rounded-full bg-[#F3E9E1] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#76574A] sm:inline-flex">
              Agora
            </span>
          )}
          {acoesDiscretas(bloco)}
          {botaoConcluir(bloco)}
        </div>
        {aberto && renderDetalhe(bloco)}
      </article>
    );
  };

  const renderCardFila = (
    grupo: (typeof gruposDoDia)[number],
    emAndamento: boolean,
  ) => {
    const primeiro = grupo.itens[0];
    const area = grupo.itens.find((item) => item.area)?.area;
    const cor = corAreaHoje(area);
    const Icone = iconeDoBloco(primeiro);
    const tudoFeito = grupo.itens.every((item) => item.concluido);
    const duracaoJanela = Math.max(
      0,
      horarioEmMinutos(grupo.fimJanela) - horarioEmMinutos(grupo.inicio),
    );
    return (
      <article className={`hoje-card overflow-hidden ${emAndamento ? "hoje-card-agora" : ""} ${tudoFeito ? "bg-white/55" : "bg-white"}`}>
        <div className="flex items-center gap-3 px-3 py-3.5 sm:gap-4 sm:px-[18px]">
          <span
            aria-hidden="true"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px]"
            style={{ color: cor.cor, background: cor.fundo }}
          >
            <Icone className="h-[22px] w-[22px]" strokeWidth={1.7} />
          </span>
          <div className="min-w-0 flex-1">
            <div className={`text-[13px] font-bold leading-snug ${tudoFeito ? "text-[#66666D] line-through" : "text-[#1C1C1E]"}`}>
              Bloco das {rotuloCurtoJanela(grupo.inicio, grupo.fimJanela)}
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#66666D]">
              <span className="hoje-mono">
                {grupo.inicio} às {grupo.fimJanela} · {formatarDuracao(duracaoJanela)}
              </span>
              {area && <span style={{ color: cor.cor }}>{area}</span>}
              <span>Fila por prioridade</span>
            </div>
          </div>
          {emAndamento && !tudoFeito && (
            <span className="hoje-mono rounded-full bg-[#F3E9E1] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#76574A]">
              Agora
            </span>
          )}
        </div>
        <ol className="border-t border-[rgba(20,20,24,0.09)]">
          {grupo.itens.map((bloco, indice) => {
            const aberto = blocoAberto === bloco.id;
            const ref = referenciaBloco(bloco);
            const ehTop = Boolean(ref) && ref === prioridadeHoje;
            return (
              <li key={bloco.id} className={ehTop ? "bg-[#F7ECE5]" : undefined}>
                <div className="flex items-center gap-2 py-1.5 pl-4 pr-3 sm:gap-3.5 sm:pl-[42px] sm:pr-4">
                  <span className="hoje-mono shrink-0 text-[11px] text-[#76574A]">
                    {String(indice + 1).padStart(2, "0")}
                  </span>
                  <button
                    type="button"
                    className="min-w-0 flex-1 py-2 text-left"
                    aria-expanded={aberto}
                    onClick={() => setBlocoAberto(aberto ? null : bloco.id)}
                  >
                    <span className={`block text-[12px] leading-snug ${bloco.concluido ? "text-[#66666D] line-through" : "text-[#29292D]"}`}>
                      {bloco.titulo}
                    </span>
                    {(ehTop || bloco.area) && (
                      <span className="mt-0.5 flex items-center gap-1 text-[10px] text-[#66666D]">
                        {ehTop && (
                          <Star
                            className="h-3 w-3 fill-current text-[#76574A]"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {bloco.area}
                          {ehTop ? " · prioridade do dia" : ""}
                        </span>
                      </span>
                    )}
                  </button>
                  {acoesDiscretas(bloco)}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={concluindoId === bloco.id}
                    onClick={() => marcarFeito(bloco)}
                    className="min-h-11 shrink-0 rounded-[10px] border-[rgba(122,92,77,0.4)] bg-transparent px-3.5 text-[11px] font-semibold text-[#76574A] hover:bg-[#F7ECE5] hover:text-[#76574A] disabled:opacity-60"
                  >
                    {concluindoId === bloco.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : bloco.concluido ? (
                      "Desmarcar"
                    ) : (
                      "Concluir"
                    )}
                  </Button>
                </div>
                {aberto && renderDetalhe(bloco)}
              </li>
            );
          })}
        </ol>
      </article>
    );
  };

  const diaSemana = agora
    .toLocaleDateString("pt-BR", { weekday: "short" })
    .replace(".", "")
    .toUpperCase();
  const diaMes = agora
    .toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })
    .replace(/\./g, "")
    .replace(" de ", " ")
    .replace(" de ", " ")
    .toUpperCase();
  const inicioAno = new Date(agora.getFullYear(), 0, 1);
  const semanaDoAno = Math.ceil(
    ((agora.getTime() - inicioAno.getTime()) / 86400000 + inicioAno.getDay() + 1) / 7,
  );
  const agoraMin = agora.getHours() * 60 + agora.getMinutes();

  return (
    <AppShell>
      <PendenciasDeOntem
        aberta={!pendenciasFechadas && pendenciasDeOntem.length > 0}
        blocos={pendenciasDeOntem}
        dataLabel="ontem"
        onFeito={marcarFeito}
        onMotivo={async (bloco, motivo, observacao) => {
          await registrarMotivoDireto(bloco, motivo, observacao);
        }}
        onFechar={fecharPendencias}
      />
      <div className="hoje-premium mx-auto max-w-[1180px]">
        <header className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <div className="hoje-mono text-[11px] tracking-[0.14em] text-[#76574A]">
              {diaSemana} · {diaMes} · SEMANA {semanaDoAno}
            </div>
            <h1 className="hoje-title mt-1.5 text-[22px] leading-none sm:text-[24px]">Hoje</h1>
          </div>
          <div
            className="hoje-card px-4 py-3 text-right"
            title="Blocos feitos em relação aos blocos da semana cujo horário já terminou"
          >
            <div className="hoje-mono text-[10px] uppercase tracking-[0.14em] text-[#66666D]">
              Cumprimento da agenda da semana
            </div>
            <div className="hoje-title mt-1 text-[19px] leading-none">
              {isLoading || metrica.pct == null ? "0%" : `${metrica.pct}%`}
            </div>
            <div className="mt-1 text-[10px] text-[#66666D]">
              {metrica.feitos} de {metrica.total} blocos que já passaram
            </div>
          </div>
        </header>

        <section
          aria-label="Prioridade do dia"
          className="hoje-panel mt-7 p-5"
        >
          <div className="flex flex-wrap items-center gap-4">
            <span
              aria-hidden="true"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-[rgba(122,92,77,0.13)] text-[#76574A]"
            >
              <Star
                className={`h-[22px] w-[22px] ${prioridadeHoje ? "fill-current" : ""}`}
                strokeWidth={1.7}
              />
            </span>
            <div className="min-w-[200px] flex-1">
              <h2 className="text-[13px] font-bold">Prioridade do dia</h2>
              <p className="mt-0.5 text-[12px] text-[#66666D]">
                Uma escolha só, feita na manhã do dia. Pode deixar em branco.
              </p>
            </div>
            <label className="min-w-[240px] flex-1 sm:max-w-sm">
              <span className="sr-only">Escolher a prioridade do dia</span>
              <select
                value={prioridadeHoje ?? ""}
                disabled={
                  isLoading ||
                  definirPrioridade.isPending ||
                  opcoesPrioridade.length === 0
                }
                onChange={(event) =>
                  escolherPrioridadeNoSeletor(event.target.value)
                }
                className="min-h-11 w-full rounded-[12px] border border-[rgba(20,20,24,0.16)] bg-white px-3 text-[13px] text-[#1C1C1E] focus:outline-none focus:ring-2 focus:ring-[#7A5C4D] disabled:opacity-60"
              >
                <option value="">Sem prioridade definida</option>
                {opcoesPrioridade.map(({ referencia, bloco }) => (
                  <option key={referencia} value={referencia}>
                    {bloco.inicio} · {bloco.titulo}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!isLoading && opcoesPrioridade.length === 0 && (
            <p className="mt-3 text-[12px] text-[#66666D]">
              Sem blocos hoje para escolher.
            </p>
          )}
        </section>

        <div className="mt-5">
          {isLoading ? (
            <Skeleton className="h-44 w-full rounded-[20px]" />
          ) : prioridade ? (
            <PrioridadeCard
              bloco={prioridade.bloco}
              ehTop={prioridade.ehTop}
              agora={agora}
              inicioLocal={inicioLocal(prioridade.bloco.id)}
              pendente={alternarCronometro.isPending || concluindoId === prioridade.bloco.id}
              onTimer={() => alternarTimer(prioridade.bloco)}
              onFeito={() => marcarFeito(prioridade.bloco)}
            />
          ) : (
            <div className="hoje-card border-dashed p-6 text-center">
              <CheckCircle2 className="mx-auto h-6 w-6 text-[#3D7A4C]" strokeWidth={1.7} />
              <p className="mt-2 text-[12px] font-semibold">
                {blocosHoje.length ? "Tudo feito por hoje." : "Tarefa-mestra de hoje ainda não definida."}
              </p>
              {!blocosHoje.length && (
                <>
                  <p className="mx-auto mt-1 max-w-sm text-[11px] text-[#66666D]">
                    Uma prioridade por dia, dentro de até 70% do dia planejado. Escolha a de hoje no seletor acima.
                  </p>
                  <Button asChild size="sm" variant="outline" className="mt-3 min-h-11 rounded-[12px] border-[rgba(122,92,77,0.4)] text-[#76574A] hover:bg-[#F7ECE5] hover:text-[#76574A]">
                    <Link to="/planejamento-semanal"><CalendarCheck className="mr-1.5 h-4 w-4" />Planejar a semana</Link>
                  </Button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="mt-7 flex flex-wrap items-start gap-7">
          <section aria-label="Agenda de hoje" className="min-w-0 flex-[999_1_520px]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 pl-[76px] sm:pl-[84px]">
              <h2 className="text-[12px] font-bold text-[#1C1C1E]">Agenda de hoje</h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] text-[#66666D]">
                {areasDoDia.map(({ area, cor }) => (
                  <span key={area} className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: cor }} />
                    {area}
                  </span>
                ))}
                {ocupadosGoogle > 0 && <span>{ocupadosGoogle} ocupado(s) no Google</span>}
                {semMotivo > 0 && (
                  <span className="flex items-center gap-1 font-semibold text-[#76574A]">
                    <CircleSlash className="h-3.5 w-3.5" strokeWidth={1.7} />
                    {semMotivo} sem motivo
                  </span>
                )}
              </div>
            </div>

            {isLoading ? (
              <div className="space-y-2 pl-[76px] sm:pl-[84px]">
                {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[76px] w-full rounded-[16px]" />)}
              </div>
            ) : blocosDoDia.length === 0 ? (
              <p className="hoje-card ml-[76px] py-8 text-center text-[12px] text-[#66666D] sm:ml-[84px]">
                Sem blocos hoje.
              </p>
            ) : (
              <>
                <ol className="flex flex-col gap-2">
                  {linhasCalendario.map((linha) => {
                    if (linha.tipo === "livre") {
                      return (
                        <li key={`livre-${linha.inicio}`} className="flex items-stretch gap-3 sm:gap-4">
                          <div className="hoje-mono w-12 shrink-0 pt-2 text-right text-[11px] text-[#66666D]">
                            {linha.inicio}
                          </div>
                          <div aria-hidden="true" className="hoje-linha w-px shrink-0" />
                          <div className="hoje-mono min-w-0 flex-1 rounded-[10px] border border-dashed border-[rgba(20,20,24,0.18)] px-[18px] py-2 text-[11px] text-[#66666D]">
                            Livre · {formatarDuracao(linha.minutos)}
                          </div>
                        </li>
                      );
                    }
                    const grupo = linha.grupo;
                    const emAndamento =
                      agoraMin >= horarioEmMinutos(grupo.inicio) &&
                      agoraMin < horarioEmMinutos(grupo.fimJanela);
                    return (
                      <li
                        key={`${grupo.inicio}-${grupo.itens[0].id}`}
                        className="flex items-stretch gap-3 sm:gap-4"
                      >
                        <div className="hoje-mono w-12 shrink-0 pt-[26px] text-right text-[11px] text-[#66666D]">
                          {grupo.inicio}
                        </div>
                        <div aria-hidden="true" className="hoje-linha w-px shrink-0" />
                        <div className="min-w-0 flex-1">
                          {grupo.agrupado
                            ? renderCardFila(grupo, emAndamento)
                            : renderCardUnico(grupo.itens[0], emAndamento)}
                        </div>
                      </li>
                    );
                  })}
                </ol>
                <p className="ml-[76px] mt-3 border-t border-[rgba(20,20,24,0.09)] pt-3 text-[10px] text-[#66666D] sm:ml-[84px]">
                  Toque numa tarefa para abrir as opções. Registrar o motivo explica o que houve, mas não marca o bloco como feito.
                </p>
              </>
            )}
          </section>

          <aside className="flex w-full flex-[1_0_280px] flex-col gap-4 xl:sticky xl:top-6 xl:w-[280px]">
            <section aria-label="Progresso do dia" className="hoje-panel flex flex-col items-center gap-4 p-6">
              <div
                aria-label={`${progressoDia.pct}% do dia concluído`}
                className="grid h-[168px] w-[168px] place-items-center rounded-full shadow-[0_0_48px_rgba(122,92,77,0.2)]"
                style={{
                  background: `conic-gradient(#8B6B5B ${Math.round(progressoDia.pct * 3.6)}deg, rgba(20,20,24,0.09) 0deg)`,
                }}
              >
                <div className="flex h-[146px] w-[146px] flex-col items-center justify-center rounded-full bg-white">
                  <div className="hoje-title text-[26px] leading-none">{progressoDia.pct}%</div>
                  <div className="mt-1 text-[11px] text-[#66666D]">
                    {progressoDia.feitos} de {progressoDia.total} tarefas
                  </div>
                </div>
              </div>
              <div className="flex w-full justify-between border-t border-[rgba(20,20,24,0.09)] pt-3.5">
                <div>
                  <div className="hoje-mono text-[13px]">{formatarDuracao(progressoDia.minutos)}</div>
                  <div className="text-[11px] text-[#66666D]">em tarefas</div>
                </div>
                <div className="text-right">
                  <div className="hoje-mono text-[13px] text-[#76574A]">{formatarDuracao(progressoDia.faltam)}</div>
                  <div className="text-[11px] text-[#66666D]">faltam</div>
                </div>
              </div>
            </section>

            <section aria-label="Foco do dia" className="rounded-[20px] border border-[rgba(122,92,77,0.4)] bg-[linear-gradient(160deg,rgba(122,92,77,0.07),rgba(122,92,77,0.03))] p-6">
              <div className="hoje-mono text-[10px] uppercase tracking-[0.18em] text-[#76574A]">
                Foco do dia
              </div>
              <div className="hoje-title mt-2.5 text-[16px] leading-[1.3]">
                {prioridade
                  ? prioridade.bloco.titulo
                  : blocosHoje.length
                    ? "Tudo feito por hoje."
                    : "Tarefa-mestra de hoje ainda não definida."}
              </div>
              {prioridade && (
                <div className="hoje-mono mt-2 text-[11px] text-[#66666D]">
                  {prioridade.bloco.inicio} às {prioridade.bloco.fim}
                  {prioridade.bloco.area ? ` · ${prioridade.bloco.area}` : ""}
                </div>
              )}
            </section>

            <section aria-label="Tempo por área" className="hoje-panel flex flex-col gap-3.5 p-6">
              <div className="hoje-mono text-[10px] uppercase tracking-[0.18em] text-[#66666D]">
                Tempo por área
              </div>
              {tempoPorArea.length === 0 ? (
                <p className="text-[12px] text-[#66666D]">Sem blocos hoje.</p>
              ) : (
                tempoPorArea.map(({ area, minutos, largura }) => (
                  <div key={area}>
                    <div className="flex justify-between gap-3 text-[12px]">
                      <span>{area}</span>
                      <span className="hoje-mono text-[#66666D]">{formatarDuracao(minutos)}</span>
                    </div>
                    <div className="mt-[7px] h-[3px] bg-[rgba(20,20,24,0.08)]">
                      <div
                        className="h-[3px]"
                        style={{ width: `${largura}%`, background: corAreaHoje(area).cor }}
                      />
                    </div>
                  </div>
                ))
              )}
            </section>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}

function PrioridadeCard({
  bloco,
  ehTop,
  agora,
  inicioLocal,
  pendente,
  onTimer,
  onFeito,
}: {
  bloco: BlocoAgendaDia;
  ehTop: boolean;
  agora: Date;
  inicioLocal: number | null;
  pendente: boolean;
  onTimer: () => void;
  onFeito: () => void;
}) {
  const duracaoSeg = Math.max(0, (horarioEmMinutos(bloco.fim) - horarioEmMinutos(bloco.inicio)) * 60);
  const ativo = bloco.agendamento ? Boolean(bloco.agendamento.cronometro_iniciado_em) : Boolean(inicioLocal);
  const decorrido = bloco.agendamento
    ? segundosDoCronometro(bloco.agendamento, agora.getTime())
    : inicioLocal
      ? Math.floor((agora.getTime() - inicioLocal) / 1000)
      : 0;
  const restante = duracaoSeg - decorrido;
  const pct = duracaoSeg ? Math.min(100, (decorrido / duracaoSeg) * 100) : 0;
  const iniciado = ativo || decorrido > 0;

  return (
    <section className="hoje-panel border-[rgba(122,92,77,0.4)] p-5 sm:p-6">
      <div className="hoje-mono flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#76574A]">
        {ehTop ? <Star className="h-3.5 w-3.5" /> : <Target className="h-3.5 w-3.5" />}
        {/* Sem escolha dela, isto é sugestão, não prioridade. A tela não
            pode dar a entender que ela decidiu o que não decidiu. */}
        {ehTop ? "Tarefa-mestra do dia" : "Sugestão de tarefa-mestra"}
      </div>
      <p className="mt-1 text-[11px] text-[#66666D]">Uma prioridade por dia. Faça esta primeiro.</p>
      <h2 className="hoje-title mt-1 text-[16px] leading-tight">{bloco.titulo}</h2>
      <p className="hoje-mono mt-1 text-[11px] text-[#66666D]">{bloco.inicio} às {bloco.fim} · {bloco.detalhe}</p>

      {iniciado && (
        <div className="mt-4">
          <div className="flex items-end justify-between gap-4 tabular-nums">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Já passou</div>
              <div className="hoje-title text-[19px]">{formatCronometro(decorrido)}</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{restante >= 0 ? "Falta para o fim do bloco" : "Passou do bloco"}</div>
              <div className={`hoje-title text-[19px] ${restante < 0 ? "text-[#76574A]" : ""}`}>{formatCronometro(Math.abs(restante))}</div>
            </div>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-[linear-gradient(135deg,#8B6B5B,#6D5043)] transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      {(bloco.primeiroPasso || bloco.versaoMinima) && (
        <div className="mt-4 space-y-2 rounded-[16px] border border-[rgba(20,20,24,0.08)] bg-[#F7F7F8] p-3">
          {bloco.primeiroPasso && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#76574A]">Primeiro passo (2 min)</div>
              <p className="text-[12px] font-medium">{bloco.primeiroPasso}</p>
            </div>
          )}
          {bloco.versaoMinima && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Versão mínima aceitável</div>
              <p className="text-[12px] font-medium">{bloco.versaoMinima}</p>
            </div>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button className="hoje-primary min-h-11 rounded-[12px] gap-2 px-5" disabled={pendente} onClick={onTimer}>
          {ativo ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {ativo ? "Pausar" : iniciado ? "Continuar" : "Começar"}
        </Button>
        <Button variant="outline" className="min-h-11 rounded-[12px] border-[rgba(122,92,77,0.4)] gap-2 px-5 text-[#76574A] hover:bg-[#F7ECE5] hover:text-[#76574A]" disabled={pendente} onClick={onFeito}>
          <CheckCircle2 className="h-4 w-4" />Marcar feito
        </Button>
      </div>
    </section>
  );
}
