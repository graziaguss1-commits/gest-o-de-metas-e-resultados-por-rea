import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ListChecks, Plus, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePlanos } from "@/hooks/usePlanos";
import { useMetas, useMetasArquivadas } from "@/hooks/useMetas";
import { PlanoCard } from "@/components/planos/PlanoCard";
import { NovoPlanoModal } from "@/components/planos/NovoPlanoModal";
import { contagemTarefas, planosVisiveis } from "@/lib/planosMeta";

export default function PlanosPage() {
  const [searchParams] = useSearchParams();
  const metaId = searchParams.get("meta");
  // Filtro explícito pela meta mostra também meta finalizada ou arquivada,
  // para consultar depois as tarefas guardadas. Sem filtro, arquivadas
  // continuam fora da lista geral.
  const { data: planos, isLoading, isError, refetch } = usePlanos({
    incluirArquivadas: !!metaId,
  });
  const { data: metas } = useMetas();
  const { data: arquivadas } = useMetasArquivadas();
  const [novoOpen, setNovoOpen] = useState(false);

  const visiveis = useMemo(
    () => planosVisiveis(planos ?? [], metaId),
    [planos, metaId],
  );
  const tarefas = contagemTarefas(visiveis);
  const metaArquivada = metaId
    ? (arquivadas?.find((meta) => meta.id === metaId) ?? null)
    : null;
  const nomeMeta = metaId
    ? (metas?.find((meta) => meta.id === metaId)?.nome ??
      metaArquivada?.nome ??
      visiveis[0]?.meta?.nome ??
      null)
    : null;

  return (
    <AppShell>
      <div className="space-y-5">
        {metaId && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link to="/metas">
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                Voltar para Metas
              </Link>
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <Link to="/planos">
                <X className="h-4 w-4 mr-1.5" />
                Ver todos os planos
              </Link>
            </Button>
          </div>
        )}

        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold">
              {metaId
                ? `Tarefas da meta${nomeMeta ? `: ${nomeMeta}` : ""}`
                : "Planos de Ação"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {visiveis.length} {visiveis.length === 1 ? "plano" : "planos"} ·{" "}
              {tarefas.concluidas} de {tarefas.total}{" "}
              {tarefas.total === 1 ? "tarefa concluída" : "tarefas concluídas"}
            </p>
            {metaArquivada && (
              <p className="mt-2 inline-flex rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">
                Meta finalizada ou arquivada · tarefas guardadas para consulta
              </p>
            )}
          </div>
          {!metaArquivada && (
            <Button
              onClick={() => setNovoOpen(true)}
              style={{ backgroundColor: "var(--color-blue)", color: "white" }}
              className="hover:opacity-90"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              {metaId ? "Novo plano desta meta" : "Novo plano"}
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="grid md:grid-cols-2 gap-3">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : isError ? (
          <div className="metasia-card p-8 text-center space-y-3">
            <p className="text-sm text-muted-foreground">Não foi possível carregar os planos.</p>
            <Button variant="outline" onClick={() => refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : visiveis.length === 0 ? (
          <EmptyState
            filtrado={!!metaId}
            arquivada={!!metaArquivada}
            nomeMeta={nomeMeta}
            onNovo={() => setNovoOpen(true)}
          />
        ) : (
          <div className="grid md:grid-cols-2 gap-3 items-start">
            {visiveis.map((p) => (
              <PlanoCard key={p.id} plano={p} />
            ))}
          </div>
        )}
      </div>

      <NovoPlanoModal
        key={metaId ?? "todos"}
        open={novoOpen}
        onOpenChange={setNovoOpen}
        metaInicialId={metaId}
      />
    </AppShell>
  );
}

function EmptyState({
  filtrado,
  arquivada,
  nomeMeta,
  onNovo,
}: {
  filtrado: boolean;
  arquivada: boolean;
  nomeMeta: string | null;
  onNovo: () => void;
}) {
  return (
    <div className="metasia-card p-12 flex flex-col items-center text-center space-y-4">
      <div
        className="h-16 w-16 rounded-full flex items-center justify-center"
        style={{ backgroundColor: "var(--color-blue-soft)" }}
      >
        <ListChecks className="h-8 w-8" style={{ color: "var(--color-blue)" }} />
      </div>
      <h2 className="text-lg font-semibold">
        {filtrado ? "Esta meta ainda não tem tarefas" : "Nenhum plano de ação ainda"}
      </h2>
      <p className="text-sm text-muted-foreground max-w-md">
        {arquivada
          ? "Esta meta foi finalizada ou arquivada sem planos vinculados. Nada foi apagado, só não havia tarefa guardada nela."
          : filtrado
            ? `Crie o primeiro plano${nomeMeta ? ` de ${nomeMeta}` : " desta meta"} com as tarefas que fazem a meta andar. Ele já nasce vinculado a ela.`
            : "Crie planos para organizar entregas vinculadas a metas, ou peça à IA para gerar um plano a partir da análise de uma meta em risco."}
      </p>
      {!arquivada && (
        <Button
          onClick={onNovo}
          style={{ backgroundColor: "var(--color-blue)", color: "white" }}
          className="hover:opacity-90"
        >
          <Plus className="h-4 w-4 mr-1.5" />
          {filtrado ? "Criar primeiro plano desta meta" : "Criar primeiro plano"}
        </Button>
      )}
    </div>
  );
}
