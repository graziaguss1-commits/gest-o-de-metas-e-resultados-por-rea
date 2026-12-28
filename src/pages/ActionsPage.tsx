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
  actionQuadrant,
  useActions,
  useCreateAction,
  useToggleAction,
  type ActionItem,
} from "@/hooks/useActions";
import { AgendarAcaoAvulsaModal } from "@/components/actions/AgendarAcaoAvulsaModal";
import { ordenarUrgentes, prazoEmPalavras } from "@/lib/urgentes";
import { toast } from "sonner";

const AREAS = ["Clínica", "Mentoria", "Pessoal"];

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
  const ordenados = useMemo(() => ordenarUrgentes(actions ?? []), [actions]);
  const abertos = ordenados.filter((a) => !a.concluida);
  const concluidos = ordenados.filter((a) => a.concluida);
  const atrasados = abertos.filter((a) => prazoEmPalavras(a.prazo).estado === "atrasado").length;
  const paraHoje = abertos.filter((a) => prazoEmPalavras(a.prazo).estado === "hoje").length;

  const linha = (action: ActionItem) => {
    const prazo = prazoEmPalavras(action.prazo);
    const style = PRAZO_STYLE[prazo.estado];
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

        <section>
          <div className="mb-3">
            <h2 className="font-display text-xl font-semibold">Para resolver</h2>
            <p className="text-xs text-muted-foreground">
              Ordenado pelo prazo mais próximo. Antes de assumir, pergunte: dá para delegar? Se der,
              coloque na semana como cobrança, não como execução sua.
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

        {abertos.length > 0 && (
          <details className="performance-card p-4 md:p-6">
            <summary className="cursor-pointer">
              <span className="font-display text-lg font-semibold">Matriz impacto × esforço</span>
              <span className="block text-xs text-muted-foreground">
                Visão secundária para decidir o que entra primeiro quando a lista crescer.
              </span>
            </summary>
            <div className="relative mt-4 h-[360px] overflow-hidden rounded-2xl border bg-[var(--brand-light)]">
              <div className="absolute inset-x-1/2 inset-y-0 w-px bg-border" />
              <div className="absolute inset-y-1/2 inset-x-0 h-px bg-border" />
              <Quadrant label="FAZER PRIMEIRO" className="left-4 top-4" />
              <Quadrant label="PLANEJAR" className="right-4 top-4" />
              <Quadrant label="ENCAIXAR" className="bottom-4 left-4" />
              <Quadrant label="REAVALIAR" className="bottom-4 right-4" />
              {abertos.map((action, index) => (
                <span
                  key={action.id}
                  title={`${action.descricao} · ${actionQuadrant(action)}`}
                  className="absolute flex h-8 w-8 -translate-x-1/2 translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-xs font-bold text-white shadow"
                  style={{
                    left: `${6 + action.esforco * 8.8}%`,
                    bottom: `${5 + action.impacto * 8.8}%`,
                    background: "var(--brand-primary)",
                  }}
                >
                  {index + 1}
                </span>
              ))}
            </div>
            <ol className="mt-3 space-y-1 text-xs text-muted-foreground">
              {abertos.map((action, index) => (
                <li key={action.id}>
                  {index + 1}. {action.descricao} · {actionQuadrant(action)}
                </li>
              ))}
            </ol>
          </details>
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

function Quadrant({ label, className }: { label: string; className: string }) {
  return (
    <span className={`absolute text-[10px] font-bold tracking-[0.14em] text-muted-foreground ${className}`}>
      {label}
    </span>
  );
}

function CadastroRapido({ onCreated }: { onCreated: (action: ActionItem) => void }) {
  const create = useCreateAction();
  const [descricao, setDescricao] = useState("");
  const [area, setArea] = useState("Clínica");
  const [prazo, setPrazo] = useState("");
  const [impacto, setImpacto] = useState(8);
  const [esforco, setEsforco] = useState(3);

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
        Só descrição e prazo. O resto é opcional. Primeiro passo de 2 minutos: escrever aqui já tira da cabeça.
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
      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
          Impacto e esforço, só se quiser priorizar na matriz
        </summary>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <div>
            <Label>Impacto: {impacto}</Label>
            <Slider className="mt-2" value={[impacto]} min={0} max={10} step={1} onValueChange={(v) => setImpacto(v[0])} />
          </div>
          <div>
            <Label>Esforço: {esforco}</Label>
            <Slider className="mt-2" value={[esforco]} min={0} max={10} step={1} onValueChange={(v) => setEsforco(v[0])} />
          </div>
        </div>
      </details>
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
