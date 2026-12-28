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
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AREAS,
  METRIC_CONFIG,
  METRIC_TYPES,
  PERIODICIDADES,
  getMetricType,
  todayISO,
  type MetaWithResponsavel,
  type MetricType,
} from "@/lib/metas";
import { useCreateMeta, useMembros, useUpdateMeta } from "@/hooks/useMetas";
import { useAuth } from "@/hooks/useAuth";
import { ResponsaveisPicker } from "@/components/shared/ResponsaveisPicker";
import { montarDescricaoMeta, separarDescricaoMeta } from "@/lib/fase2";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Quando informada, o modal edita a meta em vez de criar uma nova. */
  meta?: MetaWithResponsavel | null;
};

export function NovaMetaModal({ open, onOpenChange, meta }: Props) {
  const isEdit = !!meta;

  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [area, setArea] = useState<string>(AREAS[0]);
  const [responsaveisIds, setResponsaveisIds] = useState<string[]>([]);
  const [metricType, setMetricType] = useState<MetricType>("quantidade");
  const [valorAlvo, setValorAlvo] = useState<string>("");
  const [unidade, setUnidade] = useState("");
  const [periodicidade, setPeriodicidade] = useState<string>("mensal");
  const [dataInicio, setDataInicio] = useState<string>(todayISO());
  const [dataFim, setDataFim] = useState<string>("");
  const [isInverse, setIsInverse] = useState(false);
  const [metaAderencia, setMetaAderencia] = useState("80");
  const [acaoSemanal, setAcaoSemanal] = useState("");
  const [avancadosAbertos, setAvancadosAbertos] = useState(false);

  const { data: membros = [] } = useMembros();
  const { user } = useAuth();
  const createMeta = useCreateMeta();
  const updateMeta = useUpdateMeta();
  const saving = createMeta.isPending || updateMeta.isPending;

  const cfg = METRIC_CONFIG[metricType];

  useEffect(() => {
    if (!open) return;
    if (meta) {
      const tipo = getMetricType(meta);
      setNome(meta.nome ?? "");
      const partes = separarDescricaoMeta(meta.descricao);
      setAcaoSemanal(partes.acaoSemanal);
      setDescricao(partes.contexto);
      setArea(meta.area ?? AREAS[0]);
      setResponsaveisIds(
        meta.responsaveis?.map((responsavel) => responsavel.id) ??
          (meta.responsavel_id ? [meta.responsavel_id] : []),
      );
      setMetricType(tipo);
      setValorAlvo(String(meta.valor_alvo ?? ""));
      setUnidade(METRIC_CONFIG[tipo].unidadeFixa ?? meta.unidade ?? "");
      setPeriodicidade(meta.periodicidade ?? "mensal");
      setDataInicio(meta.data_inicio ?? todayISO());
      setDataFim(meta.data_fim ?? "");
      setIsInverse(!!meta.is_inverse);
      setMetaAderencia(String(meta.meta_aderencia ?? 80));
    } else {
      setNome("");
      setAcaoSemanal("");
      setDescricao("");
      setArea(AREAS[0]);
      setResponsaveisIds(user?.id ? [user.id] : []);
      setMetricType("quantidade");
      setValorAlvo("");
      setUnidade("");
      setPeriodicidade("mensal");
      setDataInicio(todayISO());
      setDataFim("");
      setIsInverse(false);
      setMetaAderencia("80");
    }
  }, [open, meta, user?.id]);

  const changeMetricType = (v: string) => {
    const t = v as MetricType;
    setMetricType(t);
    const next = METRIC_CONFIG[t];
    // Nunca herda unidade de outro tipo (evita "R$" em meta de quantidade).
    if (next.unidadeFixa) setUnidade(next.unidadeFixa);
    else if (next.unidadeOpcoes) setUnidade(next.unidadeOpcoes[0]);
    else setUnidade("");

    if (t === "projeto") {
      setValorAlvo("0");
      setIsInverse(false);
      setMetaAderencia("80");
    } else {
      setValorAlvo("");
    }
  };

  const resolveUnidade = () => cfg.unidadeFixa ?? unidade.trim();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // Projeto e hábito não pedem alvo: os dois saem dos planos de ação.
    // Projeto conta planos concluídos; hábito conta cumprimentos das ações.
    const projetoAutomatico = metricType === "projeto" || metricType === "habito";
    const valor = projetoAutomatico
      ? isEdit
        ? Number(meta?.valor_alvo ?? 0)
        : 0
      : Number(valorAlvo.replace(/\./g, "").replace(",", "."));
    const unidadeFinal = resolveUnidade();

    if (!nome.trim()) return toast.error("Informe o nome da meta.");
    if (!area) return toast.error("Selecione uma área.");
    if (!metricType) return toast.error("Escolha como esta meta será medida.");
    if (responsaveisIds.length === 0)
      return toast.error("Selecione ao menos um responsável pela meta.");
    if (!projetoAutomatico && (!Number.isFinite(valor) || valor <= 0))
      return toast.error(`${cfg.alvoLabel} precisa ser um número positivo.`);
    if (!unidadeFinal)
      return toast.error(cfg.unidadeLabel ? `Informe: ${cfg.unidadeLabel}` : "Informe a unidade.");
    if (!dataInicio || !dataFim) return toast.error("Defina datas de início e fim.");
    if (dataFim < dataInicio) return toast.error("Data fim precisa ser após início.");

    const payload = {
      nome: nome.trim(),
      descricao: montarDescricaoMeta(acaoSemanal, descricao),
      area,
      responsavel_id: responsaveisIds[0] ?? null,
      valor_alvo: valor,
      unidade: unidadeFinal,
      metric_type: metricType,
      periodicidade: periodicidade as "mensal" | "trimestral" | "anual",
      data_inicio: dataInicio,
      data_fim: dataFim,
      is_inverse: projetoAutomatico ? false : isInverse,
      meta_aderencia:
        metricType === "habito"
          ? Math.min(100, Math.max(1, Number(metaAderencia) || 80))
          : undefined,
    };

    try {
      if (isEdit && meta) {
        await updateMeta.mutateAsync({
          id: meta.id as string,
          patch: payload,
          responsaveis: responsaveisIds,
        });
        toast.success("Meta atualizada com sucesso");
      } else {
        await createMeta.mutateAsync({
          ...payload,
          valor_atual: 0,
          responsaveis: responsaveisIds,
        });
        toast.success("Meta criada com sucesso");
      }
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erro ao salvar meta";
      toast.error(message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar meta" : "Nova meta"}</DialogTitle>
          <DialogDescription>
            Quatro perguntas: qual é o resultado, como mede, qual é a ação
            semanal sob seu controle e quando revisa. O resto fica em campos
            avançados.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="nome">1. Qual é o resultado? *</Label>
            <Input
              id="nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex: Converter 2 mentorados"
              required
            />
          </div>

          <Button type="button" variant="outline" size="sm" onClick={() => setAvancadosAbertos((v) => !v)} aria-expanded={avancadosAbertos}>
            {avancadosAbertos ? "Ocultar campos avançados" : "Campos avançados: área, responsáveis e contexto"}
          </Button>

          {avancadosAbertos && (
          <>
          <div className="space-y-1.5">
            <Label>Área *</Label>
            <Select value={area} onValueChange={setArea}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AREAS.map((a) => (
                  <SelectItem key={a} value={a}>
                    {a}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <div>
              <Label>Quem pode ver e executar esta meta? *</Label>
              <p className="mt-1 text-xs text-muted-foreground">
                Somente as pessoas selecionadas terão acesso. Administradores não enxergam
                metas das quais não participam.
              </p>
            </div>
            <ResponsaveisPicker
              membros={membros}
              value={responsaveisIds}
              onChange={setResponsaveisIds}
            />
          </div>

          </>
          )}

          <div className="space-y-1.5">
            <Label>2. Como mede? *</Label>
            <Select value={metricType} onValueChange={changeMetricType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {METRIC_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {METRIC_CONFIG[t].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{cfg.ajuda}</p>
          </div>

          {metricType === "habito" ? (
            <div className="rounded-xl border border-[var(--brand-accent)]/30 bg-[var(--brand-accent-soft)]/50 p-4">
              <div className="text-sm font-semibold text-[var(--brand-primary)]">
                Frequência calculada automaticamente
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                A frequência vem das ações do plano desta meta e do que você
                cumpre. Você não precisa digitar nada aqui.
              </p>
              <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                <div className="rounded-lg bg-background/70 px-3 py-2">
                  <strong>Alvo</strong>
                  <span className="block text-muted-foreground">
                    quantos cumprimentos as ações pediram até hoje
                  </span>
                </div>
                <div className="rounded-lg bg-background/70 px-3 py-2">
                  <strong>Atual</strong>
                  <span className="block text-muted-foreground">
                    quantos você já cumpriu, contados pelos blocos marcados
                  </span>
                </div>
              </div>

              {/* O patamar razoável muda de hábito para hábito: 80% de um
                  treino não é a mesma exigência que 80% de uma leitura
                  diária. Por isso é campo, não constante no código. */}
              <div className="mt-4 space-y-1.5">
                <Label htmlFor="meta-aderencia">
                  Meta de aderência semanal
                </Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="meta-aderencia"
                    type="number"
                    min={1}
                    max={100}
                    className="w-24"
                    value={metaAderencia}
                    onChange={(event) => setMetaAderencia(event.target.value)}
                  />
                  <span className="text-sm text-muted-foreground">%</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  A linha do gráfico semanal e o corte do status. Verde a
                  partir dela, vermelho abaixo da metade.
                </p>
              </div>
            </div>
          ) : metricType === "projeto" ? (
            <div className="rounded-xl border border-[var(--brand-accent)]/30 bg-[var(--brand-accent-soft)]/50 p-4">
              <div className="text-sm font-semibold text-[var(--brand-primary)]">
                Etapas calculadas automaticamente
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                Cada plano de ação vinculado a esta meta será uma nova etapa. Você não precisa
                definir o total agora.
              </p>
              <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
                <div className="rounded-lg bg-background/70 px-3 py-2">
                  <strong>1 plano vinculado</strong>
                  <span className="block text-muted-foreground">= 1 etapa do projeto</span>
                </div>
                <div className="rounded-lg bg-background/70 px-3 py-2">
                  <strong>Etapa concluída</strong>
                  <span className="block text-muted-foreground">
                    quando todas as ações do plano forem concluídas
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="alvo">{cfg.alvoLabel} *</Label>
                <div className="relative">
                  {cfg.prefixo && (
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                      {cfg.prefixo}
                    </span>
                  )}
                  <Input
                    id="alvo"
                    type="text"
                    inputMode="decimal"
                    value={valorAlvo}
                    onChange={(e) => setValorAlvo(e.target.value)}
                    placeholder={cfg.alvoPlaceholder}
                    className={cfg.prefixo ? "pl-10" : cfg.sufixo ? "pr-16" : undefined}
                    required
                  />
                  {cfg.sufixo && (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                      {cfg.sufixo}
                    </span>
                  )}
                </div>
              </div>

              {cfg.unidadeFixa ? (
                <div className="space-y-1.5">
                  <Label>Unidade</Label>
                  <div className="h-10 flex items-center rounded-md border bg-muted/40 px-3 text-sm text-muted-foreground">
                    {cfg.unidadeFixa} · definida automaticamente
                  </div>
                </div>
              ) : cfg.unidadeOpcoes ? (
                <div className="space-y-1.5">
                  <Label>{cfg.unidadeLabel} *</Label>
                  <Select value={unidade || cfg.unidadeOpcoes[0]} onValueChange={setUnidade}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {cfg.unidadeOpcoes.map((u) => (
                        <SelectItem key={u} value={u} className="capitalize">
                          {u}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label htmlFor="unidade">{cfg.unidadeLabel} *</Label>
                  <Input
                    id="unidade"
                    value={unidade}
                    onChange={(e) => setUnidade(e.target.value)}
                    placeholder={cfg.unidadePlaceholder}
                    required
                  />
                  {cfg.unidadeAjuda && (
                    <p className="text-xs text-muted-foreground">{cfg.unidadeAjuda}</p>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="acao-semanal">3. Qual é a ação semanal sob seu controle?</Label>
            <Input
              id="acao-semanal"
              value={acaoSemanal}
              onChange={(e) => setAcaoSemanal(e.target.value)}
              placeholder="Ex: iniciar 10 conversas com donos de clínica"
            />
            <p className="text-xs text-muted-foreground">
              É o que você faz toda semana, independente de resposta. Meta de
              prospecção conta mensagem enviada, nunca resposta.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label>4. Quando revisa? *</Label>
            <p className="text-xs text-muted-foreground">
              Periodicidade e janela da meta. A revisão mostra resultado,
              ritmo e um próximo ajuste.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Periodicidade *</Label>
              <Select value={periodicidade} onValueChange={setPeriodicidade}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PERIODICIDADES.map((p) => (
                    <SelectItem key={p} value={p} className="capitalize">
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inicio">Início *</Label>
              <Input
                id="inicio"
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fim">Fim *</Label>
              <Input
                id="fim"
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                required
              />
            </div>
          </div>

          {avancadosAbertos && metricType !== "projeto" && (
            <div className="flex items-center justify-between gap-3 rounded-lg border p-3 bg-muted/30">
              <div className="space-y-0.5">
                <Label className="cursor-pointer">Meta inversa (menor é melhor)</Label>
                <p className="text-xs text-muted-foreground">
                  Para churn, tempo de resposta, custos, etc.
                </p>
              </div>
              <Switch checked={isInverse} onCheckedChange={setIsInverse} />
            </div>
          )}

          {avancadosAbertos && (
          <div className="space-y-1.5">
            <Label htmlFor="desc">Contexto adicional (opcional)</Label>
            <Textarea
              id="desc"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Contexto, fórmula de cálculo, fonte de dados…"
              rows={3}
            />
          </div>
          )}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={saving}
              style={{ backgroundColor: "var(--color-blue)", color: "white" }}
              className="hover:opacity-90"
            >
              {saving ? "Salvando…" : isEdit ? "Salvar alterações" : "Criar meta"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
