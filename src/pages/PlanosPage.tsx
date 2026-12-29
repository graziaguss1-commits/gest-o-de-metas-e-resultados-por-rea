import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ListChecks, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useExecucoes,
  usePlanos,
  type PlanoWithMeta,
} from "@/hooks/usePlanos";
import { useMetas, useMetasArquivadas } from "@/hooks/useMetas";
import { PlanoCard } from "@/components/planos/PlanoCard";
import { NovoPlanoModal } from "@/components/planos/NovoPlanoModal";
import { tarefaEmDia } from "@/lib/execucao";
import { gruposDePlanos, planosVisiveis } from "@/lib/planosMeta";

const BOTAO =
  "h-11 rounded-[10px] border-[rgba(20,20,24,0.16)] bg-white px-3 text-[12px] font-bold text-[#1C1C1E] hover:bg-[#F7ECE5] hover:text-[#1C1C1E] sm:h-9";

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
  const { data: execucoes = [] } = useExecucoes();
  const [escolhidoId, setEscolhidoId] = useState<string | null>(null);
  const metaArquivada = metaId
    ? (arquivadas?.find((meta) => meta.id === metaId) ?? null)
    : null;
  const nomeMeta = metaId
    ? (metas?.find((meta) => meta.id === metaId)?.nome ??
      metaArquivada?.nome ??
      visiveis[0]?.meta?.nome ??
      null)
    : null;

  const grupos = useMemo(() => gruposDePlanos(visiveis), [visiveis]);
  const emOrdem = grupos.flatMap((grupo) => grupo.planos);
  // Plano excluído ou filtrado some da lista: cai no primeiro, nunca em branco.
  const escolhido =
    emOrdem.find((plano) => plano.id === escolhidoId) ?? emOrdem[0] ?? null;
  const emDia = (plano: PlanoWithMeta) =>
    plano.tarefas.filter((tarefa) => tarefaEmDia(tarefa, execucoes)).length;
  const contagem = (plano: PlanoWithMeta) =>
    `${emDia(plano)}/${plano.tarefas.length}`;
  const totalAcoes = visiveis.reduce((soma, p) => soma + p.tarefas.length, 0);
  const totalEmDia = visiveis.reduce((soma, p) => soma + emDia(p), 0);

  return (
    <AppShell>
      <div className="performance-page calendario-premium space-y-4">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="calendario-mono text-[11px] uppercase tracking-[0.14em] text-[#4A4A50]">
              {visiveis.length} {visiveis.length === 1 ? "plano" : "planos"} ·{" "}
              {totalEmDia} de {totalAcoes} ações em dia
            </div>
            <h1 className="calendario-title mt-1 text-[22px] leading-tight sm:text-[24px]">
              {metaId
                ? `Tarefas da meta${nomeMeta ? `: ${nomeMeta}` : ""}`
                : "Planos de Ação"}
            </h1>
            {metaArquivada && (
              <p className="mt-1 text-[12px] text-[#55555C]">
                Meta finalizada ou arquivada. Tarefas guardadas para consulta.
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {metaId && (
              <>
                <Button variant="outline" className={BOTAO} asChild>
                  <Link to="/metas">
                    <ArrowLeft className="mr-1.5 h-4 w-4" />
                    Voltar para Metas
                  </Link>
                </Button>
                <Button variant="outline" className={BOTAO} asChild>
                  <Link to="/planos">Ver todos os planos</Link>
                </Button>
              </>
            )}
            {!metaArquivada && (
              <Button
                onClick={() => setNovoOpen(true)}
                className="calendario-primary h-11 rounded-[10px] px-3 text-[12px] font-bold sm:h-9"
              >
                <Plus className="mr-1.5 h-4 w-4" />
                {metaId ? "Novo plano desta meta" : "Novo plano"}
              </Button>
            )}
          </div>
        </header>

        {isLoading ? (
          <Skeleton className="h-72 w-full rounded-[20px]" />
        ) : isError ? (
          <div className="calendario-card space-y-3 p-8 text-center">
            <p className="text-[12px] text-[#55555C]">
              Não foi possível carregar os planos.
            </p>
            <Button variant="outline" className={BOTAO} onClick={() => refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : !escolhido ? (
          <EmptyState
            filtrado={!!metaId}
            arquivada={!!metaArquivada}
            nomeMeta={nomeMeta}
            onNovo={() => setNovoOpen(true)}
          />
        ) : (
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            {/* No celular a lista inteira empurraria as ações para longe. */}
            <label className="block text-[12px] font-bold lg:hidden">
              Escolha o plano
              <select
                value={escolhido.id}
                onChange={(event) => setEscolhidoId(event.target.value)}
                className="mt-1 h-11 w-full rounded-[10px] border border-[rgba(20,20,24,0.16)] bg-white px-3 text-[13px] font-semibold"
              >
                {grupos.map((grupo) => (
                  <optgroup key={grupo.nome} label={grupo.nome}>
                    {grupo.planos.map((plano) => (
                      <option key={plano.id} value={plano.id}>
                        {plano.titulo} ({contagem(plano)})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>

            <nav
              aria-label="Planos"
              className="hidden w-[250px] shrink-0 space-y-3 lg:block"
            >
              {grupos.map((grupo) => (
                <div key={grupo.nome}>
                  <h2 className="calendario-mono mb-1.5 text-[11px] uppercase tracking-[0.14em] text-[#55555C]">
                    {grupo.nome}
                  </h2>
                  <ul className="space-y-1">
                    {grupo.planos.map((plano) => {
                      const ativo = plano.id === escolhido.id;
                      return (
                        <li key={plano.id}>
                          <button
                            type="button"
                            aria-current={ativo ? "true" : undefined}
                            onClick={() => setEscolhidoId(plano.id)}
                            className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-[10px] border px-3 py-2 text-left text-[12px] font-bold leading-snug ${
                              ativo
                                ? "border-transparent bg-[#7A5C4D] text-white"
                                : "border-[rgba(20,20,24,0.09)] bg-white text-[#1C1C1E] hover:bg-[#F7ECE5]"
                            }`}
                          >
                            <span>{plano.titulo}</span>
                            <span
                              className="calendario-mono shrink-0 text-[11px] font-normal"
                              title="Ações em dia"
                            >
                              {contagem(plano)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>

            <div className="min-w-0 flex-1">
              <PlanoCard key={escolhido.id} plano={escolhido} />
            </div>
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
