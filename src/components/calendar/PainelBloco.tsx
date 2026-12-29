import { useEffect, type DragEvent } from "react";
import { Check, Loader2, X } from "lucide-react";
import { TaskTimerButton } from "@/components/calendar/TaskTimerButton";
import type { Agendamento } from "@/lib/agenda";

export type ItemPainelBloco = {
  id: string;
  titulo: string;
  concluido: boolean;
  podeConcluir: boolean;
  pendente?: boolean;
  /** Horário próprio da tarefa, quando o bloco junta horários diferentes. */
  hora?: string | null;
  /** Presente quando a tarefa pode ser cronometrada. */
  agendamento?: Agendamento | null;
  arrastavel?: boolean;
};

export type BlocoSelecionado = {
  chave: string;
  data: string;
  inicio: string;
  fim: string;
  titulo: string;
  aviso?: string | null;
  /** Choque de horário: o painel destaca em vermelho. */
  choque?: string | null;
  itens: ItemPainelBloco[];
};

const horaCurta = (hora: string) => {
  const [h, m] = hora.split(":");
  return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
};

function rotuloDiaBloco(data: string, inicio: string, fim: string) {
  const dia = new Date(`${data}T12:00:00`);
  const nome = dia
    .toLocaleDateString("pt-BR", { weekday: "long" })
    .replace("-feira", "");
  const capitalizado = nome.charAt(0).toUpperCase() + nome.slice(1);
  return `${capitalizado}, ${dia.getDate()} · ${horaCurta(inicio)} às ${horaCurta(fim)}`;
}

type AcoesDoBloco = {
  onConcluirItem: (item: ItemPainelBloco) => void;
  onAbrirItem?: (item: ItemPainelBloco) => void;
  onAlternarTimer?: (agendamento: Agendamento) => void;
  onArrastarItem?: (event: DragEvent, item: ItemPainelBloco) => void;
};

/** Conteúdo do bloco, igual no cartão ao lado da grade e na folha do celular. */
export function ConteudoBloco({
  bloco,
  onFechar,
  onConcluirItem,
  onAbrirItem,
  onAlternarTimer,
  onArrastarItem,
}: AcoesDoBloco & { bloco: BlocoSelecionado; onFechar?: () => void }) {
  const feitas = bloco.itens.filter((item) => item.concluido).length;
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div
          className="text-[11px] text-[#55555C]"
          style={{ fontFamily: "'JetBrains Mono', monospace" }}
        >
          {rotuloDiaBloco(bloco.data, bloco.inicio, bloco.fim)}
        </div>
        {onFechar && (
          <button
            type="button"
            aria-label="Fechar"
            title="Fechar"
            onClick={onFechar}
            className="-mr-2 -mt-3 grid h-11 w-11 shrink-0 place-items-center rounded-full text-[#66666D] hover:bg-[#F7ECE5] hover:text-[#4A342A]"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
      <h2
        className="mt-1 text-[19px] font-light leading-tight text-[#1C1C1E]"
        style={{ fontFamily: "'Fraunces', Georgia, serif" }}
      >
        {bloco.titulo}
      </h2>
      <p className="mt-1 text-[11px] text-[#66666D]">
        {feitas} de {bloco.itens.length}{" "}
        {bloco.itens.length === 1 ? "feita" : "feitas"}
      </p>
      {bloco.choque && (
        <div className="mt-3 rounded-[10px] bg-[#FBEAEA] px-3 py-2 text-[12px] leading-relaxed text-[#7D1D22]">
          {bloco.choque}
        </div>
      )}
      {bloco.aviso && (
        <div className="mt-3 rounded-[10px] bg-[#F7ECE5] px-3 py-2 text-[12px] leading-relaxed text-[#4A342A]">
          {bloco.aviso}
        </div>
      )}
      <ol className="mt-2">
        {bloco.itens.map((item) => {
          const texto = (
            <>
              {item.hora && (
                <span
                  className="mr-1.5 text-[10px] text-[#76574A]"
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  {horaCurta(item.hora)}
                </span>
              )}
              {item.titulo}
            </>
          );
          const classeTexto = `min-w-0 flex-1 text-left text-[12px] leading-snug ${
            item.concluido ? "text-[#66666D] line-through" : "text-[#1C1C1E]"
          }`;
          return (
            <li
              key={item.id}
              draggable={Boolean(onArrastarItem && item.arrastavel)}
              onDragStart={(event) => onArrastarItem?.(event, item)}
              className={`flex items-center gap-2.5 border-t border-[rgba(20,20,24,0.08)] py-1.5 first:border-t-0 ${
                onArrastarItem && item.arrastavel ? "cursor-grab active:cursor-grabbing" : ""
              }`}
            >
              <button
                type="button"
                disabled={!item.podeConcluir || item.pendente}
                aria-label={
                  item.concluido ? `Reabrir ${item.titulo}` : `Concluir ${item.titulo}`
                }
                title={
                  item.podeConcluir
                    ? item.concluido
                      ? "Reabrir"
                      : "Concluir"
                    : "Sem conclusão neste bloco"
                }
                onClick={() => onConcluirItem(item)}
                className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border text-white transition lg:h-8 lg:w-8 ${
                  item.concluido
                    ? "border-transparent bg-[linear-gradient(135deg,#8B6B5B,#6D5043)]"
                    : "border-[rgba(20,20,24,0.30)] bg-white hover:border-[#7A5C4D]"
                } ${item.podeConcluir ? "" : "cursor-default opacity-50"}`}
              >
                {item.pendente ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#76574A]" />
                ) : item.concluido ? (
                  <Check className="h-4 w-4" />
                ) : null}
              </button>
              {onAbrirItem ? (
                <button
                  type="button"
                  title="Editar, reagendar ou excluir"
                  onClick={() => onAbrirItem(item)}
                  className={`${classeTexto} min-h-11 lg:min-h-8`}
                >
                  {texto}
                </button>
              ) : (
                <span className={classeTexto}>{texto}</span>
              )}
              {onAlternarTimer && item.agendamento && !item.concluido && (
                <TaskTimerButton
                  agendamento={item.agendamento}
                  pending={item.pendente}
                  showLabel={false}
                  className="h-8 min-w-8 shrink-0 justify-center"
                  onToggle={onAlternarTimer}
                />
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/**
 * Detalhe do bloco sem sair da tela: painel à direita no computador e
 * folha por baixo no celular. Clicar em outro bloco troca o conteúdo,
 * fechar volta para a grade do mesmo jeito que estava.
 */
export function PainelBloco({
  bloco,
  onFechar,
  soTelaPequena = false,
  ...acoes
}: AcoesDoBloco & {
  bloco: BlocoSelecionado | null;
  onFechar: () => void;
  /** Na tela larga o detalhe já aparece ao lado da grade. */
  soTelaPequena?: boolean;
}) {
  useEffect(() => {
    if (!bloco) return;
    const aoTeclar = (event: KeyboardEvent) => {
      if (event.key === "Escape") onFechar();
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [bloco, onFechar]);

  if (!bloco) return null;
  const esconder = soTelaPequena ? "xl:hidden" : "";

  return (
    <>
      <button
        type="button"
        aria-label="Fechar detalhe do bloco"
        onClick={onFechar}
        className={`fixed inset-0 z-40 bg-[rgba(28,28,30,0.28)] sm:bg-transparent ${esconder}`}
      />
      <aside
        aria-label={`Detalhe do bloco ${bloco.titulo}`}
        className={`fixed inset-x-0 bottom-0 z-50 max-h-[82dvh] overflow-y-auto rounded-t-[20px] border border-[rgba(20,20,24,0.09)] bg-white p-5 shadow-[0_18px_50px_rgba(20,20,30,0.22)] sm:inset-x-auto sm:bottom-auto sm:right-5 sm:top-5 sm:max-h-[calc(100dvh-40px)] sm:w-[380px] sm:rounded-[20px] ${esconder}`}
        style={{ fontFamily: "'Manrope', system-ui, sans-serif" }}
      >
        <ConteudoBloco bloco={bloco} onFechar={onFechar} {...acoes} />
      </aside>
    </>
  );
}
