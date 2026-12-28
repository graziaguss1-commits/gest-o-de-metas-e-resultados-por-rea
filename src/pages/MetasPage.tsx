import { useMemo, useState } from "react";
import { ListChecks, Plus, Target } from "lucide-react";
import { Link } from "react-router-dom";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { MetaCard } from "@/components/metas/MetaCard";
import { NovaMetaModal } from "@/components/metas/NovaMetaModal";
import { LancarResultadoModal } from "@/components/metas/LancarResultadoModal";
import { HistoricoModal } from "@/components/metas/HistoricoModal";
import { FinalizarMetaModal } from "@/components/metas/FinalizarMetaModal";
import { toast } from "sonner";
import {
  useArquivarMeta,
  useComentariosDasMetas,
  useMetas,
  useMetasArquivadas,
} from "@/hooks/useMetas";
import {
  AREAS,
  ehMeta2027,
  extrairAprendizadoFinalizacao,
  formatProgresso,
  percentualAtingido,
  type MetaWithResponsavel,
  type Status,
} from "@/lib/metas";
import { cn } from "@/lib/utils";

const STATUS_FILTERS: { value: "todas" | Status; label: string }[] = [
  { value: "todas", label: "Todas" },
  { value: "verde", label: "No prazo" },
  { value: "amarelo", label: "Em atenção" },
  { value: "vermelho", label: "Em risco" },
];

export default function MetasPage() {
  const { data: metas, isLoading, isError, refetch } = useMetas();
  const { data: arquivadas } = useMetasArquivadas();
  const arquivar = useArquivarMeta();
  const [verArquivadas, setVerArquivadas] = useState(false);
  const [novaOpen, setNovaOpen] = useState(false);
  const [lancarMetaId, setLancarMetaId] = useState<string | undefined>(undefined);
  const [lancarOpen, setLancarOpen] = useState(false);
  const [historicoMeta, setHistoricoMeta] = useState<MetaWithResponsavel | null>(null);
  const [editMeta, setEditMeta] = useState<MetaWithResponsavel | null>(null);
  const [finalizarMeta, setFinalizarMeta] = useState<MetaWithResponsavel | null>(null);
  const { data: comentariosArquivadas = [] } = useComentariosDasMetas(
    (arquivadas ?? []).map((m) => m.id),
  );

  const [filtroArea, setFiltroArea] = useState<string>("todas");
  // Padrão 2027 quando essas metas existem. As antigas continuam a um
  // toque, em Todas, sem apagar nada.
  const [escopo, setEscopo] = useState<"2027" | "todas">("2027");
  const [filtroStatus, setFiltroStatus] = useState<"todas" | Status>("todas");

  const tem2027 = useMemo(() => (metas ?? []).some(ehMeta2027), [metas]);
  const areasPresentes = useMemo(
    () => [...new Set((metas ?? []).map((m) => m.area))].sort((a, b) => {
      const ia = (AREAS as readonly string[]).indexOf(a);
      const ib = (AREAS as readonly string[]).indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b, "pt-BR");
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    }),
    [metas],
  );

  const filtered = useMemo(() => {
    const items = metas ?? [];
    return items.filter((m) => {
      if (tem2027 && escopo === "2027" && !ehMeta2027(m)) return false;
      if (filtroArea !== "todas" && m.area !== filtroArea) return false;
      if (filtroStatus !== "todas" && m.status !== filtroStatus) return false;
      return true;
    });
  }, [metas, tem2027, escopo, filtroArea, filtroStatus]);

  const porArea = useMemo(() => {
    const grupos = new Map<string, MetaWithResponsavel[]>();
    for (const meta of filtered) {
      const lista = grupos.get(meta.area) ?? [];
      lista.push(meta);
      grupos.set(meta.area, lista);
    }
    return areasPresentes
      .filter((area) => grupos.has(area))
      .map((area) => ({ area, metas: grupos.get(area)! }));
  }, [filtered, areasPresentes]);

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold">{tem2027 && escopo === "2027" ? "Metas 2027" : "Minhas Metas"}</h1>
            <p className="text-sm text-muted-foreground">
              {filtered.length} {filtered.length === 1 ? "meta" : "metas"} em leitura. Resultado, ação semanal e ritmo em cada card.
            </p>
          </div>
          <Button
            onClick={() => setNovaOpen(true)}
            style={{ backgroundColor: "var(--color-blue)", color: "white" }}
            className="hover:opacity-90"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Nova meta
          </Button>
        </div>

        {/* Filtros */}
        <div className="metasia-card p-4 flex flex-wrap items-end gap-3">
          <div className="space-y-1.5 min-w-[160px]">
            <label className="text-xs font-medium text-muted-foreground">Área</label>
            <Select value={filtroArea} onValueChange={setFiltroArea}>
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas as áreas</SelectItem>
                {areasPresentes.map((a) => (
                  <SelectItem key={a} value={a}>
                    {a}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {tem2027 && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Ano</label>
              <div className="flex gap-1.5">
                {(["2027", "todas"] as const).map((valor) => (
                  <button
                    key={valor}
                    type="button"
                    onClick={() => setEscopo(valor)}
                    className={cn(
                      "text-xs font-medium px-3 py-1.5 rounded-full border transition-colors",
                      escopo === valor
                        ? "border-transparent text-white"
                        : "border-border bg-card hover:bg-muted/60",
                    )}
                    style={escopo === valor ? { backgroundColor: "var(--color-blue)" } : undefined}
                  >
                    {valor === "2027" ? "2027" : "Todas"}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5 flex-1 min-w-[220px]">
            <label className="text-xs font-medium text-muted-foreground">Status</label>
            <div className="flex flex-wrap gap-1.5">
              {STATUS_FILTERS.map((f) => {
                const active = filtroStatus === f.value;
                return (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setFiltroStatus(f.value)}
                    className={cn(
                      "text-xs font-medium px-3 py-1.5 rounded-full border transition-colors",
                      active
                        ? "border-transparent text-white"
                        : "border-border bg-card hover:bg-muted/60",
                    )}
                    style={
                      active
                        ? f.value === "todas"
                          ? { backgroundColor: "var(--color-blue)" }
                          : f.value === "verde"
                            ? { backgroundColor: "var(--color-green)" }
                            : f.value === "amarelo"
                              ? { backgroundColor: "var(--color-amber)" }
                              : { backgroundColor: "var(--color-red)" }
                        : undefined
                    }
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Lista */}
        {isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : isError ? (
          <div className="metasia-card p-8 text-center space-y-3">
            <p className="text-sm text-muted-foreground">Não foi possível carregar as metas.</p>
            <Button variant="outline" onClick={() => refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            hasFilters={filtroArea !== "todas" || filtroStatus !== "todas" || (tem2027 && escopo === "2027")}
            onNova={() => setNovaOpen(true)}
            onClear={() => {
              setFiltroArea("todas");
              setEscopo("todas");
              setFiltroStatus("todas");
            }}
          />
        ) : (
          <div className="space-y-6">
            {porArea.map((grupo) => (
              <section key={grupo.area} className="space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">{grupo.area}</h2>
                {grupo.metas.map((meta) => (
              <MetaCard
                key={meta.id}
                meta={meta}
                onLancarResultado={(m) => {
                  setLancarMetaId(m.id);
                  setLancarOpen(true);
                }}
                onVerHistorico={(m) => setHistoricoMeta(m)}
                onEditar={(m) => {
                  setEditMeta(m);
                  setNovaOpen(true);
                }}
                onFinalizar={(m) => setFinalizarMeta(m)}
              />
                ))}
              </section>
            ))}
          </div>
        )}

        {/* Sem caminho de volta, arquivar seria apagar com outro nome. */}
        {(arquivadas?.length ?? 0) > 0 && (
          <section className="mt-6 rounded-2xl border bg-card p-4">
            <button
              type="button"
              className="flex w-full items-center justify-between text-left"
              onClick={() => setVerArquivadas((v) => !v)}
            >
              <span className="text-sm font-semibold">
                Finalizadas e arquivadas ({arquivadas!.length})
              </span>
              <span className="text-xs text-muted-foreground">
                {verArquivadas ? "ocultar" : "mostrar"}
              </span>
            </button>
            {verArquivadas && (
              <div className="mt-3 space-y-2">
                {arquivadas!.map((meta) => {
                  const percentual = percentualAtingido(
                    meta.valor_atual,
                    meta.valor_alvo,
                    meta.is_inverse,
                  );
                  const aprendizado = extrairAprendizadoFinalizacao(
                    comentariosArquivadas.filter((c) => c.meta_id === meta.id),
                  );
                  return (
                  <div
                    key={meta.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{meta.nome}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {meta.area} · finalizada ou arquivada em{" "}
                        {new Date(meta.arquivada_em!).toLocaleDateString("pt-BR")}
                      </div>
                      <div className="mt-1 text-xs">
                        Resultado final: <strong>{formatProgresso(meta)}</strong>
                        {percentual !== null && <> · {percentual}% do alvo</>}
                      </div>
                      {aprendizado && (
                        <div className="mt-1 text-xs text-muted-foreground">
                          O que ficou: {aprendizado}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" asChild>
                        <Link to={`/planos?meta=${meta.id}`}>
                          <ListChecks className="h-4 w-4 mr-1.5" />
                          Ver tarefas
                        </Link>
                      </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={arquivar.isPending}
                      onClick={() =>
                        arquivar.mutate(
                          { id: meta.id, arquivar: false },
                          {
                            onSuccess: () => toast.success("Meta reaberta e de volta ao painel."),
                            onError: (e) =>
                              toast.error(
                                e instanceof Error ? e.message : "Não foi possível reabrir.",
                              ),
                          },
                        )
                      }
                    >
                      Reabrir
                    </Button>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      <NovaMetaModal
        open={novaOpen}
        onOpenChange={(v) => {
          setNovaOpen(v);
          if (!v) setEditMeta(null);
        }}
        meta={editMeta}
      />
      <LancarResultadoModal
        open={lancarOpen}
        onOpenChange={(v) => {
          setLancarOpen(v);
          if (!v) setLancarMetaId(undefined);
        }}
        metaId={lancarMetaId}
      />
      <FinalizarMetaModal
        open={!!finalizarMeta}
        onOpenChange={(v) => !v && setFinalizarMeta(null)}
        meta={finalizarMeta}
      />
      <HistoricoModal
        open={!!historicoMeta}
        onOpenChange={(v) => !v && setHistoricoMeta(null)}
        meta={historicoMeta}
      />
    </AppShell>
  );
}

function EmptyState({
  hasFilters,
  onNova,
  onClear,
}: {
  hasFilters: boolean;
  onNova: () => void;
  onClear: () => void;
}) {
  return (
    <div className="metasia-card p-12 flex flex-col items-center text-center space-y-4">
      <div
        className="h-16 w-16 rounded-full flex items-center justify-center"
        style={{ backgroundColor: "var(--color-blue-soft)" }}
      >
        <Target className="h-8 w-8" style={{ color: "var(--color-blue)" }} />
      </div>
      {hasFilters ? (
        <>
          <h2 className="text-lg font-semibold">Nenhuma meta atende a esses filtros</h2>
          <p className="text-sm text-muted-foreground max-w-md">
            Ajuste os filtros acima para ver mais resultados ou crie uma nova meta.
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClear}>
              Limpar filtros
            </Button>
            <Button
              onClick={onNova}
              style={{ backgroundColor: "var(--color-blue)", color: "white" }}
              className="hover:opacity-90"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Nova meta
            </Button>
          </div>
        </>
      ) : (
        <>
          <h2 className="text-lg font-semibold">Nenhuma meta cadastrada ainda</h2>
          <p className="text-sm text-muted-foreground max-w-md">
            Crie sua primeira meta para começar a acompanhar resultados, lançar entregas e
            receber análises de saúde com IA.
          </p>
          <Button
            onClick={onNova}
            style={{ backgroundColor: "var(--color-blue)", color: "white" }}
            className="hover:opacity-90"
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Criar primeira meta
          </Button>
        </>
      )}
    </div>
  );
}
