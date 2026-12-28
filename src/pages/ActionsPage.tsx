import { useMemo, useState } from "react";
import { CalendarClock, CheckCircle2, Plus, Siren } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import {
  useActions,
  useCreateAction,
  useToggleAction,
  type ActionItem,
} from "@/hooks/useActions";
import { AgendarAcaoAvulsaModal } from "@/components/actions/AgendarAcaoAvulsaModal";
import {
  ehPrioridadeMaxima,
  impactoPorImportancia,
  ordenarImpactoEsforco,
  ordenarUrgentes,
  prazoEmPalavras,
  quadranteEisenhower,
  quadranteImpactoEsforco,
  QUADRANTES_EISENHOWER,
  QUADRANTES_IMPACTO_ESFORCO,
  type QuadranteEisenhowerId,
  type QuadranteImpactoEsforcoId,
} from "@/lib/urgentes";
import { toast } from "sonner";

const AREAS = ["Clínica", "Mentoria", "Pessoal"];

const EISENHOWER_STYLE: Record<QuadranteEisenhowerId, { color: string; soft: string }> = {
  "fazer-agora": { color: "var(--color-red)", soft: "var(--color-red-bg)" },
  agendar: { color: "var(--brand-navy)", soft: "var(--brand-navy-soft)" },
  delegar: { color: "var(--color-amber)", soft: "var(--color-amber-bg, var(--brand-accent-soft))" },
  "eliminar-ou-reavaliar": { color: "var(--muted-foreground)", soft: "var(--muted)" },
};

const IMPACTO_STYLE: Record<QuadranteImpactoEsforcoId, { color: string; soft: string }> = {
  "fazer-primeiro": { color: "var(--color-green)", soft: "var(--color-green-bg)" },
  planejar: { color: "var(--brand-navy)", soft: "var(--brand-navy-soft)" },
  encaixar: { color: "var(--brand-accent)", soft: "var(--brand-accent-soft)" },
  reavaliar: { color: "var(--color-red)", soft: "var(--color-red-bg)" },
};

type VisaoUrgentes = "lista" | "eisenhower" | "impacto-esforco";

const PRAZO_STYLE: Record<string, { color: string; soft: string }> = {
  atrasado: { color: "var(--color-red)", soft: "var(--color-red-bg)" },
  hoje: { color: "var(--color-amber)", soft: "var(--color-amber-bg, var(--brand-accent-soft))" },
  amanha: { color: "var(--brand-primary)", soft: "var(--brand-primary-soft)" },
  futuro: { color: "var(--brand-navy)", soft: "var(--brand-navy-soft)" },
  "sem-prazo": { color: "var(--muted-foreground)", soft: "var(--muted)" },
};

export default function ActionsPage() {
  const { data: actions, isLoading } = useActions();
  const toggle = useToggleAction();
  const [agendar, setAgendar] = useState<ActionItem | null>(null);
  const [visao, setVisao] = useState<VisaoUrgentes>("lista");
  const ordenados = useMemo(() => ordenarUrgentes(actions ?? []), [actions]);
  const abertos = ordenados.filter((a) => !a.concluida);
  const concluidos = ordenados.filter((a) => a.concluida);
  const atrasados = abertos.filter((a) => prazoEmPalavras(a.prazo).estado === "atrasado").length;
  const paraHoje = abertos.filter((a) => prazoEmPalavras(a.prazo).estado === "hoje").length;

  const linha = (action: ActionItem) => {
    const prazo = prazoEmPalavras(action.prazo);
    const style = PRAZO_STYLE[prazo.estado];
    const quadrante = quadranteEisenhower(action);
    const quadranteStyle = EISENHOWER_STYLE[quadrante.id];
    return (
      <div
        key={action.id}
        className={`flex items-start gap-3 p-4 ${action.concluida ? "opacity-50" : ""}`}
        style={
          !action.concluida && (prazo.estado === "atrasado" || prazo.estado === "hoje")
            ? { background: style.soft }
            : undefined
        }
      >
        <Checkbox
          checked={action.concluida}
          onCheckedChange={(v) => toggle.mutate({ id: action.id, concluida: v === true })}
          className="mt-0.5"
          aria-label={`Concluir ${action.descricao}`}
        />
        <div className="min-w-0 flex-1">
          <div className={`text-sm font-semibold ${action.concluida ? "line-through" : ""}`}>
            {action.descricao}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>{action.area}</span>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
              style={{ color: style.color, background: style.soft }}
            >
              {prazo.texto}
            </span>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
              style={{ color: quadranteStyle.color, background: quadranteStyle.soft }}
              title={`Matriz de Eisenhower: ${quadrante.detalhe}`}
            >
              {quadrante.label}
            </span>
            {ehPrioridadeMaxima(action) && (
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                style={{ color: "var(--color-green)", background: "var(--color-green-bg)" }}
                title="Alto impacto e baixo esforço: fazer primeiro"
              >
                Prioridade máxima
              </span>
            )}
            {action.data_agendada && action.hora_inicio && (
              <span>
                na semana:{" "}
                {new Date(`${action.data_agendada}T12:00:00`).toLocaleDateString("pt-BR")} às{" "}
                {action.hora_inicio.slice(0, 5)}
              </span>
            )}
          </div>
          {!action.concluida && (
            <Button size="sm" variant="ghost" className="mt-2 h-7 px-2 text-xs" onClick={() => setAgendar(action)}>
              <CalendarClock className="mr-1.5 h-3.5 w-3.5" />
              {action.data_agendada ? "Mudar na semana" : "Colocar na semana"}
            </Button>
          )}
        </div>
      </div>
    );
  };

  return (
    <AppShell>
      <div className="performance-page space-y-6">
        <header>
          <div className="eyebrow mb-2">FORA DA META, MAS URGENTE</div>
          <h1 className="font-display text-3xl font-semibold">Urgentes fora da meta</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            O que não está em nenhuma meta, mas precisa resolver. Anote aqui para tirar da cabeça,
            resolva um por vez e coloque na semana sem passar de 70% do dia planejado.
          </p>
          {(atrasados > 0 || paraHoje > 0) && (
            <p className="mt-2 text-sm font-semibold">
              {atrasados > 0 && <span style={{ color: "var(--color-red)" }}>{atrasados} atrasado{atrasados > 1 ? "s" : ""}</span>}
              {atrasados > 0 && paraHoje > 0 && " · "}
              {paraHoje > 0 && <span>{paraHoje} para hoje</span>}
            </p>
          )}
        </header>

        <CadastroRapido onCreated={setAgendar} />

        <div className="inline-flex flex-wrap rounded-xl border bg-card p-1" role="tablist" aria-label="Visões de urgentes">
          {(
            [
              ["lista", "Lista"],
              ["eisenhower", "Eisenhower"],
              ["impacto-esforco", "Impacto x esforço"],
            ] as [VisaoUrgentes, string][]
          ).map(([valor, rotulo]) => (
            <Button
              key={valor}
              type="button"
              size="sm"
              role="tab"
              aria-selected={visao === valor}
              variant={visao === valor ? "default" : "ghost"}
              onClick={() => setVisao(valor)}
            >
              {rotulo}
            </Button>
          ))}
        </div>

        {visao === "lista" && (
          <>

        <section>
          <div className="mb-3">
            <h2 className="font-display text-xl font-semibold">Para resolver</h2>
            <p className="text-xs text-muted-foreground">
              Atrasado e de hoje primeiro. Depois, alto impacto e baixo esforço sobe na frente.
              Antes de assumir, pergunte: dá para delegar?
            </p>
          </div>
          <div className="performance-card overflow-hidden">
            {isLoading ? (
              <div className="p-8 text-center text-sm text-muted-foreground">Carregando...</div>
            ) : abertos.length === 0 ? (
              <div className="flex flex-col items-center p-10 text-center">
                <CheckCircle2 className="mb-3 h-8 w-8 text-[var(--color-green)]" />
                <h3 className="font-display text-lg font-semibold">Nada urgente aberto</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Quando aparecer algo fora da meta que não pode esperar, anote no campo acima.
                </p>
              </div>
            ) : (
              <div className="divide-y">{abertos.map(linha)}</div>
            )}
          </div>
        </section>

        {concluidos.length > 0 && (
          <details className="performance-card overflow-hidden">
            <summary className="cursor-pointer p-4 text-sm font-semibold">
              Concluídos ({concluidos.length})
            </summary>
            <div className="divide-y border-t">{concluidos.map(linha)}</div>
          </details>
        )}

          </>
        )}

        {visao === "eisenhower" && (
        <section>
          <div className="mb-3">
            <h2 className="font-display text-xl font-semibold">Matriz de Eisenhower</h2>
            <p className="text-xs text-muted-foreground">
              Regra simples: importante é o que você marca como importante no cadastro. Urgente é
              prazo atrasado, hoje ou amanhã. Sem prazo não é urgente até você dar um prazo.
            </p>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {QUADRANTES_EISENHOWER.map((quadrante) => {
              const itens = abertos.filter(
                (action) => quadranteEisenhower(action).id === quadrante.id,
              );
              const style = EISENHOWER_STYLE[quadrante.id];
              return (
                <div key={quadrante.id} className="performance-card overflow-hidden">
                  <div className="p-4" style={{ background: style.soft }}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold" style={{ color: style.color }}>
                        {quadrante.label}
                      </h3>
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                        style={{ color: style.color, background: "var(--card)" }}
                      >
                        {itens.length}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium">{quadrante.detalhe}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{quadrante.orientacao}</p>
                  </div>
                  {itens.length === 0 ? (
                    <p className="p-4 text-xs text-muted-foreground">Nada aqui agora.</p>
                  ) : (
                    <div className="divide-y">{itens.map(linha)}</div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        )}

        {visao === "impacto-esforco" && (
        <section>
          <div className="mb-3">
            <h2 className="font-display text-xl font-semibold">Matriz impacto x esforço</h2>
            <p className="text-xs text-muted-foreground">
              Sempre priorize alto impacto e baixo esforço. Esse quadrante vem primeiro, ordenado
              por maior impacto e menor esforço.
            </p>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {QUADRANTES_IMPACTO_ESFORCO.map((quadrante) => {
              const itens = ordenarImpactoEsforco(
                abertos.filter((action) => quadranteImpactoEsforco(action).id === quadrante.id),
              );
              const style = IMPACTO_STYLE[quadrante.id];
              const destaque = quadrante.id === "fazer-primeiro";
              return (
                <div
                  key={quadrante.id}
                  className="performance-card overflow-hidden"
                  style={destaque ? { outline: `2px solid ${style.color}`, outlineOffset: "-2px" } : undefined}
                >
                  <div className="p-4" style={{ background: style.soft }}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-semibold" style={{ color: style.color }}>
                        {quadrante.label}
                        {destaque && " · prioridade máxima"}
                      </h3>
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                        style={{ color: style.color, background: "var(--card)" }}
                      >
                        {itens.length}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium">{quadrante.detalhe}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{quadrante.orientacao}</p>
                  </div>
                  {itens.length === 0 ? (
                    <p className="p-4 text-xs text-muted-foreground">Nada aqui agora.</p>
                  ) : (
                    <div className="divide-y">{itens.map(linha)}</div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
        )}

        <AgendarAcaoAvulsaModal
          open={!!agendar}
          onOpenChange={(value) => !value && setAgendar(null)}
          action={agendar}
        />
      </div>
    </AppShell>
  );
}


function CadastroRapido({ onCreated }: { onCreated: (action: ActionItem) => void }) {
  const create = useCreateAction();
  const [descricao, setDescricao] = useState("");
  const [area, setArea] = useState("Clínica");
  const [prazo, setPrazo] = useState("");
  const [impacto, setImpacto] = useState(8);
  const [esforco, setEsforco] = useState(3);
  const importante = impacto >= 6;
  const setImportante = (valor: boolean) => setImpacto(impactoPorImportancia(valor));
  const quadrantePrevisto = quadranteEisenhower({ prazo: prazo || null, impacto });
  const quadranteStyle = EISENHOWER_STYLE[quadrantePrevisto.id];
  const prioridadeMaxima = ehPrioridadeMaxima({ impacto, esforco });

  const submit = async (agendarDepois: boolean) => {
    if (!descricao.trim()) return;
    try {
      const created = await create.mutateAsync({
        descricao: descricao.trim(),
        area,
        impacto,
        esforco,
        prazo: prazo || null,
      });
      toast.success("Urgente anotado");
      setDescricao("");
      setPrazo("");
      setImpacto(8);
      setEsforco(3);
      if (agendarDepois) onCreated(created);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar");
    }
  };

  return (
    <section className="performance-card p-4 md:p-6">
      <div className="flex items-center gap-2">
        <Siren className="h-5 w-5 text-[var(--color-red)]" />
        <h2 className="font-display text-lg font-semibold">Anotar um urgente</h2>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Descrição, prazo e uma pergunta: é importante? Primeiro passo de 2 minutos: escrever aqui já tira da cabeça.
      </p>
      <div className="mt-4 grid gap-3 md:grid-cols-[1fr_160px_160px]">
        <div>
          <Label htmlFor="urgente-descricao">O que precisa resolver?</Label>
          <Input
            id="urgente-descricao"
            className="mt-2"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit(false)}
            placeholder="Ex.: responder a vigilância sanitária"
          />
        </div>
        <div>
          <Label>Área</Label>
          <Select value={area} onValueChange={setArea}>
            <SelectTrigger className="mt-2">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AREAS.map((item) => (
                <SelectItem key={item} value={item}>
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="urgente-prazo">Prazo</Label>
          <Input
            id="urgente-prazo"
            type="date"
            className="mt-2"
            value={prazo}
            onChange={(e) => setPrazo(e.target.value)}
          />
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium">É importante?</span>
        <div className="inline-flex rounded-xl border bg-card p-1" role="group" aria-label="É importante?">
          <Button
            type="button"
            size="sm"
            variant={importante ? "default" : "ghost"}
            aria-pressed={importante}
            onClick={() => setImportante(true)}
          >
            Sim
          </Button>
          <Button
            type="button"
            size="sm"
            variant={!importante ? "default" : "ghost"}
            aria-pressed={!importante}
            onClick={() => setImportante(false)}
          >
            Não
          </Button>
        </div>
        <span
          className="rounded-full px-3 py-1 text-xs font-semibold"
          style={{ color: quadranteStyle.color, background: quadranteStyle.soft }}
          aria-live="polite"
        >
          Cai em: {quadrantePrevisto.label} · {quadrantePrevisto.detalhe}
        </span>
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <Label>Impacto: {impacto}</Label>
          <Slider className="mt-2" value={[impacto]} min={0} max={10} step={1} onValueChange={(v) => setImpacto(v[0])} />
          <p className="mt-1 text-xs text-muted-foreground">Impacto 6 ou mais conta como importante na Eisenhower.</p>
        </div>
        <div>
          <Label>Esforço: {esforco}</Label>
          <Slider className="mt-2" value={[esforco]} min={0} max={10} step={1} onValueChange={(v) => setEsforco(v[0])} />
          <p className="mt-1 text-xs text-muted-foreground">Alto impacto e baixo esforço é prioridade máxima.</p>
        </div>
      </div>
      {prioridadeMaxima && (
        <p className="mt-3">
          <span
            className="rounded-full px-3 py-1 text-xs font-semibold"
            style={{ color: "var(--color-green)", background: "var(--color-green-bg)" }}
          >
            Prioridade máxima: alto impacto e baixo esforço
          </span>
        </p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        O prazo define a urgência: atrasado, hoje ou amanhã é urgente. Sem prazo, não é urgente
        até você dar um prazo.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button className="brand-button" disabled={!descricao.trim() || create.isPending} onClick={() => submit(false)}>
          <Plus className="mr-2 h-4 w-4" />
          Anotar urgente
        </Button>
        <Button variant="outline" disabled={!descricao.trim() || create.isPending} onClick={() => submit(true)}>
          <CalendarClock className="mr-2 h-4 w-4" />
          Anotar e colocar na semana
        </Button>
      </div>
    </section>
  );
}
