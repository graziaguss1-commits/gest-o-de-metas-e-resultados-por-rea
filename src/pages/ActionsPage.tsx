import { useMemo, useState } from "react";
import { CalendarClock, CheckCircle2, GraduationCap, Plus, Siren, Stethoscope, UserRound } from "lucide-react";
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
  agendar: { color: "#7A5C4D", soft: "#F7ECE5" },
  delegar: { color: "#76574A", soft: "#F3E9E1" },
  "eliminar-ou-reavaliar": { color: "var(--muted-foreground)", soft: "var(--muted)" },
};

const IMPACTO_STYLE: Record<QuadranteImpactoEsforcoId, { color: string; soft: string }> = {
  "fazer-primeiro": { color: "var(--color-green)", soft: "var(--color-green-bg)" },
  planejar: { color: "#7A5C4D", soft: "#F7ECE5" },
  encaixar: { color: "#76574A", soft: "#F3E9E1" },
  reavaliar: { color: "var(--color-red)", soft: "var(--color-red-bg)" },
};

type VisaoUrgentes = "lista" | "eisenhower" | "impacto-esforco";

const PRAZO_STYLE: Record<string, { color: string; soft: string }> = {
  atrasado: { color: "var(--color-red)", soft: "var(--color-red-bg)" },
  hoje: { color: "#7A5C4D", soft: "#F7ECE5" },
  amanha: { color: "#76574A", soft: "#F3E9E1" },
  futuro: { color: "#66666D", soft: "#F1F1F3" },
  "sem-prazo": { color: "var(--muted-foreground)", soft: "var(--muted)" },
};

const AREA_STYLE: Record<string, { color: string; soft: string; icon: typeof Stethoscope }> = {
  "Clínica": { color: "#2F7D5B", soft: "rgba(47,125,91,.12)", icon: Stethoscope },
  Mentoria: { color: "#76574A", soft: "rgba(122,92,77,.13)", icon: GraduationCap },
  Pessoal: { color: "#7A5C4D", soft: "rgba(122,92,77,.13)", icon: UserRound },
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

  const linha = (action: ActionItem, destaque = false) => {
    const prazo = prazoEmPalavras(action.prazo);
    const style = PRAZO_STYLE[prazo.estado];
    const quadrante = quadranteEisenhower(action);
    const quadranteStyle = EISENHOWER_STYLE[quadrante.id];
    const areaStyle = AREA_STYLE[action.area] ?? AREA_STYLE.Pessoal;
    const AreaIcon = areaStyle.icon;
    return (
      <div
        key={action.id}
        className={`urgentes-card urgentes-task flex flex-wrap items-center gap-x-2 gap-y-2 p-2.5 sm:flex-nowrap sm:gap-3 sm:px-3 sm:py-2 ${destaque ? "urgentes-task-first" : ""} ${action.concluida ? "opacity-50" : ""}`}
      >
        <Checkbox
          checked={action.concluida}
          onCheckedChange={(v) => toggle.mutate({ id: action.id, concluida: v === true })}
          className="urgentes-check h-11 w-11 shrink-0 rounded-full border-0 bg-transparent data-[state=checked]:bg-transparent data-[state=checked]:text-white"
          aria-label={`Concluir ${action.descricao}`}
        />
        <span
          className="hidden h-8 w-8 shrink-0 place-items-center rounded-[12px] min-[420px]:grid"
          style={{ color: areaStyle.color, background: areaStyle.soft }}
          aria-hidden="true"
        >
          <AreaIcon className="h-4 w-4" strokeWidth={1.5} />
        </span>
        <div className="min-w-0 flex-1 basis-40">
          <div className={`text-[12px] font-bold leading-snug text-[#1C1C1E] ${action.concluida ? "line-through" : ""}`}>
            {action.descricao}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[#66666D]">
            <span className="font-semibold">{action.area}</span>
            <span
              className="urgentes-tag"
              style={{ color: style.color, background: style.soft }}
            >
              {prazo.texto}
            </span>
            <span
              className="urgentes-tag"
              style={{ color: quadranteStyle.color, background: quadranteStyle.soft }}
              title={`Matriz de Eisenhower: ${quadrante.detalhe}`}
            >
              {quadrante.label}
            </span>
            {ehPrioridadeMaxima(action) && (
              <span
                className="urgentes-tag"
                style={{ color: "#76574A", background: "#F3E9E1" }}
                title="Alto impacto e baixo esforço: fazer primeiro"
              >
                Prioridade máxima
              </span>
            )}
            {action.data_agendada && action.hora_inicio && (
              <span className="urgentes-number text-[11px]">
                na semana:{" "}
                {new Date(`${action.data_agendada}T12:00:00`).toLocaleDateString("pt-BR")} às{" "}
                {action.hora_inicio.slice(0, 5)}
              </span>
            )}
          </div>
        </div>
        {!action.concluida && (
          <Button
            variant="outline"
            className="ml-auto min-h-11 sm:h-auto sm:min-h-9 shrink-0 rounded-[12px] border-[rgba(20,20,24,0.14)] bg-white px-3 text-[11px] font-bold text-[#76574A] hover:bg-[#F7ECE5] hover:text-[#76574A] sm:px-4"
            onClick={() => setAgendar(action)}
          >
            <CalendarClock className="mr-1.5 h-4 w-4" strokeWidth={1.5} />
            {action.data_agendada ? "Mudar na semana" : "Colocar na semana"}
          </Button>
        )}
      </div>
    );
  };

  return (
    <AppShell>
      <div className="performance-page urgentes-premium space-y-4 pb-4">
        <header>
          <div className="urgentes-eyebrow mb-2 text-[11px] font-semibold text-[#76574A]">FORA DA META, MAS URGENTE</div>
          <h1 className="text-[22px] font-light leading-tight text-[#1C1C1E] sm:text-[24px]">Urgentes fora da meta</h1>
          <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-[#66666D]">
            O que não está em nenhuma meta, mas precisa resolver. Anote aqui para tirar da cabeça,
            resolva um por vez e coloque na semana sem passar de 70% do dia planejado.
          </p>
          {(atrasados > 0 || paraHoje > 0) && (
            <p className="mt-2 text-[12px] font-semibold">
              {atrasados > 0 && <span style={{ color: "var(--color-red)" }}>{atrasados} atrasado{atrasados > 1 ? "s" : ""}</span>}
              {atrasados > 0 && paraHoje > 0 && " · "}
              {paraHoje > 0 && <span className="text-[#76574A]">{paraHoje} para hoje</span>}
            </p>
          )}
        </header>

        <CadastroRapido onCreated={setAgendar} />

        <div className="flex w-full flex-wrap gap-1 rounded-[14px] border border-[rgba(20,20,24,0.08)] bg-white p-1 shadow-[0_10px_30px_rgba(20,20,30,0.07)] sm:inline-flex sm:w-auto" role="tablist" aria-label="Visões de urgentes">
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
              variant="ghost"
              className={`min-h-11 sm:h-auto sm:min-h-9 flex-1 whitespace-normal rounded-[10px] px-3 text-[12px] font-bold leading-tight sm:flex-none sm:px-5 sm:text-[12px] ${visao === valor ? "bg-[#1C1C1E] text-white hover:bg-[#1C1C1E] hover:text-white" : "text-[#66666D] hover:bg-[#F7F7F8] hover:text-[#1C1C1E]"}`}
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
            <h2 className="text-[16px] font-light text-[#1C1C1E]">Para resolver</h2>
            <p className="mt-1 text-[12px] leading-relaxed text-[#66666D]">
              Atrasado e de hoje primeiro. Depois, alto impacto e baixo esforço sobe na frente.
              Antes de assumir, pergunte: dá para delegar?
            </p>
          </div>
          {isLoading ? (
            <div className="urgentes-card p-5 text-center text-[12px] text-[#66666D]">Carregando...</div>
          ) : abertos.length === 0 ? (
            <div className="urgentes-card flex flex-col items-center p-6 text-center">
              <span className="mb-3 grid h-11 w-11 place-items-center rounded-[12px] bg-[rgba(47,125,91,0.12)] text-[#2F7D5B]">
                <CheckCircle2 className="h-5 w-5" strokeWidth={1.5} />
              </span>
              <h3 className="text-[14px] font-light text-[#1C1C1E]">Nada urgente aberto</h3>
              <p className="mt-1 text-[12px] text-[#66666D]">
                Quando aparecer algo fora da meta que não pode esperar, anote no campo acima.
              </p>
            </div>
          ) : (
            <div className="space-y-2">{abertos.map((action, indice) => linha(action, indice === 0))}</div>
          )}
        </section>

        {concluidos.length > 0 && (
          <details className="urgentes-card overflow-hidden">
            <summary className="flex min-h-11 sm:h-auto sm:min-h-9 cursor-pointer items-center px-5 py-3 text-[12px] font-bold text-[#1C1C1E]">
              Concluídos ({concluidos.length})
            </summary>
            <div className="space-y-2 border-t border-[rgba(20,20,24,0.08)] bg-[#F7F7F8]/70 p-3 sm:p-4">{concluidos.map((action) => linha(action))}</div>
          </details>
        )}

          </>
        )}

        {visao === "eisenhower" && (
        <section>
          <div className="mb-3">
            <h2 className="text-[16px] font-light text-[#1C1C1E]">Matriz de Eisenhower</h2>
            <p className="mt-1 text-[12px] leading-relaxed text-[#66666D]">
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
                <div key={quadrante.id} className="urgentes-card overflow-hidden">
                  <div className="p-5" style={{ background: style.soft }}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[14px] font-light" style={{ color: style.color }}>
                        {quadrante.label}
                      </h3>
                      <span
                        className="urgentes-tag"
                        style={{ color: style.color, background: "var(--card)" }}
                      >
                        {itens.length}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium">{quadrante.detalhe}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#66666D]">{quadrante.orientacao}</p>
                  </div>
                  {itens.length === 0 ? (
                    <p className="p-5 text-[12px] text-[#66666D]">Nada aqui agora.</p>
                  ) : (
                    <div className="space-y-2 p-3 sm:p-4">{itens.map((action) => linha(action))}</div>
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
            <h2 className="text-[16px] font-light text-[#1C1C1E]">Matriz impacto x esforço</h2>
            <p className="mt-1 text-[12px] leading-relaxed text-[#66666D]">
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
                  className="urgentes-card overflow-hidden"
                  style={destaque ? { outline: "1.5px solid rgba(122,92,77,.60)", outlineOffset: "-1.5px" } : undefined}
                >
                  <div className="p-5" style={{ background: style.soft }}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[14px] font-light" style={{ color: style.color }}>
                        {quadrante.label}
                        {destaque && " · prioridade máxima"}
                      </h3>
                      <span
                        className="urgentes-tag"
                        style={{ color: style.color, background: "var(--card)" }}
                      >
                        {itens.length}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium">{quadrante.detalhe}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#66666D]">{quadrante.orientacao}</p>
                  </div>
                  {itens.length === 0 ? (
                    <p className="p-5 text-[12px] text-[#66666D]">Nada aqui agora.</p>
                  ) : (
                    <div className="space-y-2 p-3 sm:p-4">{itens.map((action) => linha(action))}</div>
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
    <section className="urgentes-card p-4 md:p-5">
      <div className="flex items-center gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-[rgba(122,92,77,0.13)] text-[#76574A]" aria-hidden="true">
          <Siren className="h-4 w-4" strokeWidth={1.5} />
        </span>
        <h2 className="text-[16px] font-light text-[#1C1C1E]">Anotar um urgente</h2>
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-[#66666D]">
        Descrição, prazo e uma pergunta: é importante? Primeiro passo de 2 minutos: escrever aqui já tira da cabeça.
      </p>
      <div className="mt-3 grid gap-4 md:grid-cols-[1fr_160px_160px]">
        <div>
          <Label htmlFor="urgente-descricao" className="urgentes-label text-[11px] font-semibold text-[#66666D]">O que precisa resolver?</Label>
          <Input
            id="urgente-descricao"
            className="urgentes-field h-11 sm:h-9 mt-1 px-3 text-[12px] md:text-[12px]"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submit(false)}
            placeholder="Ex.: responder a vigilância sanitária"
          />
        </div>
        <div>
          <Label className="urgentes-label text-[11px] font-semibold text-[#66666D]">Área</Label>
          <Select value={area} onValueChange={setArea}>
            <SelectTrigger className="urgentes-field h-11 sm:h-9 mt-1 px-3 text-[12px] md:text-[12px]">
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
          <Label htmlFor="urgente-prazo" className="urgentes-label text-[11px] font-semibold text-[#66666D]">Prazo</Label>
          <Input
            id="urgente-prazo"
            type="date"
            className="urgentes-field h-11 sm:h-9 urgentes-number mt-1 px-3 text-[12px] md:text-[12px]"
            value={prazo}
            onChange={(e) => setPrazo(e.target.value)}
          />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span className="text-[12px] font-bold text-[#1C1C1E]">É importante?</span>
        <div className="inline-flex gap-1 rounded-[14px] border border-[rgba(20,20,24,0.08)] bg-white p-1" role="group" aria-label="É importante?">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className={`min-h-11 sm:h-auto sm:min-h-9 min-w-[60px] rounded-[10px] px-5 text-[12px] font-bold ${importante ? "bg-[#1C1C1E] text-white hover:bg-[#1C1C1E] hover:text-white" : "text-[#66666D] hover:bg-[#F7F7F8] hover:text-[#1C1C1E]"}`}
            aria-pressed={importante}
            onClick={() => setImportante(true)}
          >
            Sim
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className={`min-h-11 sm:h-auto sm:min-h-9 min-w-[60px] rounded-[10px] px-5 text-[12px] font-bold ${!importante ? "bg-[#1C1C1E] text-white hover:bg-[#1C1C1E] hover:text-white" : "text-[#66666D] hover:bg-[#F7F7F8] hover:text-[#1C1C1E]"}`}
            aria-pressed={!importante}
            onClick={() => setImportante(false)}
          >
            Não
          </Button>
        </div>
        <span
          className="rounded-full px-2.5 py-1 text-[11px] font-bold"
          style={{ color: quadranteStyle.color, background: quadranteStyle.soft }}
          aria-live="polite"
        >
          Cai em: {quadrantePrevisto.label} · {quadrantePrevisto.detalhe}
        </span>
      </div>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div>
          <Label className="flex items-baseline justify-between gap-3"><span className="urgentes-label text-[11px] font-semibold text-[#66666D]">Impacto:</span><span className="urgentes-number text-[16px] font-bold text-[#7A5C4D]">{impacto}</span></Label>
          <Slider className="urgentes-slider h-11 sm:h-7 cursor-pointer" value={[impacto]} min={0} max={10} step={1} onValueChange={(v) => setImpacto(v[0])} />
          <p className="text-[11px] leading-relaxed text-[#66666D]">Impacto 6 ou mais conta como importante na Eisenhower.</p>
        </div>
        <div>
          <Label className="flex items-baseline justify-between gap-3"><span className="urgentes-label text-[11px] font-semibold text-[#66666D]">Esforço:</span><span className="urgentes-number text-[16px] font-bold text-[#7A5C4D]">{esforco}</span></Label>
          <Slider className="urgentes-slider h-11 sm:h-7 cursor-pointer" value={[esforco]} min={0} max={10} step={1} onValueChange={(v) => setEsforco(v[0])} />
          <p className="text-[11px] leading-relaxed text-[#66666D]">Alto impacto e baixo esforço é prioridade máxima.</p>
        </div>
      </div>
      {prioridadeMaxima && (
        <p className="mt-3">
          <span
            className="rounded-full px-2.5 py-1 text-[11px] font-bold"
            style={{ color: "#76574A", background: "#F3E9E1" }}
          >
            Prioridade máxima: alto impacto e baixo esforço
          </span>
        </p>
      )}
      <p className="mt-3 text-[11px] leading-relaxed text-[#66666D]">
        O prazo define a urgência: atrasado, hoje ou amanhã é urgente. Sem prazo, não é urgente
        até você dar um prazo.
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <Button variant="ghost" className="urgentes-primary min-h-11 sm:h-auto sm:min-h-9 rounded-[12px] px-6 text-[12px] font-extrabold" disabled={!descricao.trim() || create.isPending} onClick={() => submit(false)}>
          <Plus className="mr-2 h-4 w-4" strokeWidth={1.75} />
          Anotar urgente
        </Button>
        <Button variant="outline" className="min-h-11 sm:h-auto sm:min-h-9 rounded-[12px] border-[rgba(20,20,24,0.14)] bg-white px-5 text-[12px] font-bold text-[#1C1C1E] hover:bg-[#F7F7F8] hover:text-[#1C1C1E]" disabled={!descricao.trim() || create.isPending} onClick={() => submit(true)}>
          <CalendarClock className="mr-2 h-4 w-4" strokeWidth={1.5} />
          Anotar e colocar na semana
        </Button>
      </div>
    </section>
  );
}
