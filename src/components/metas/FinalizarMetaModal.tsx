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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useFinalizarMeta } from "@/hooks/useMetas";
import {
  formatDateISOToBR,
  formatProgresso,
  formatValor,
  percentualAtingido,
  type MetaWithResponsavel,
} from "@/lib/metas";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  meta: MetaWithResponsavel | null;
};

/**
 * Fechamento da meta com o resultado na frente.
 *
 * Arquivar sozinho escondia a pergunta que importa no fim do ano: quanto
 * foi atingido. Aqui ela confere o número, corrige se faltou lançamento,
 * registra o aprendizado e só então a meta sai do painel.
 */
export function FinalizarMetaModal({ open, onOpenChange, meta }: Props) {
  const finalizar = useFinalizarMeta();
  const [valor, setValor] = useState("");
  const [aprendizado, setAprendizado] = useState("");

  useEffect(() => {
    if (open && meta) {
      setValor(String(meta.valor_atual));
      setAprendizado("");
    }
  }, [open, meta]);

  if (!meta) return null;

  const valorFinal = Number(valor.replace(",", "."));
  const valorValido = valor.trim() !== "" && Number.isFinite(valorFinal);
  const percentual = valorValido
    ? percentualAtingido(valorFinal, meta.valor_alvo, meta.is_inverse)
    : null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valorValido) return toast.error("Informe o resultado final em número.");
    try {
      await finalizar.mutateAsync({
        metaId: meta.id,
        valorFinal,
        aprendizado,
      });
      toast.success("Meta finalizada. O resultado ficou guardado em Finalizadas e arquivadas.");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível finalizar a meta.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Finalizar e ver resultado</DialogTitle>
          <DialogDescription>
            Confira o resultado antes de fechar. Nada é apagado e dá para reabrir depois.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="rounded-md border bg-muted/40 px-3 py-3 space-y-1">
            <div className="text-sm font-semibold">{meta.nome}</div>
            <div className="text-xs text-muted-foreground">
              {meta.area} · {formatDateISOToBR(meta.data_inicio)} até{" "}
              {formatDateISOToBR(meta.data_fim)}
            </div>
            <div className="text-xs text-muted-foreground">
              Alvo: <strong className="text-foreground">{formatValor(meta.valor_alvo, meta.unidade)}</strong>
              {" · "}registrado hoje:{" "}
              <strong className="text-foreground">{formatProgresso(meta)}</strong>
              {meta.is_inverse && <span className="italic"> · menor é melhor</span>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="resultado-final">
              Resultado final{" "}
              <span className="text-xs font-normal text-muted-foreground">(em {meta.unidade})</span>
            </Label>
            <Input
              id="resultado-final"
              type="text"
              inputMode="decimal"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              required
            />
            <p className="text-xs text-muted-foreground">
              {percentual === null
                ? "Esta meta não tem alvo numérico, então não há percentual para calcular."
                : `Percentual atingido: ${percentual}% do alvo.`}
            </p>
          </div>

          {valorValido && valorFinal === 0 && (
            <p className="rounded-lg bg-[var(--color-amber-bg)] px-3 py-2 text-xs">
              O resultado final está em zero. Confira se é o resultado real ou se faltou
              lançar o que aconteceu antes de finalizar.
            </p>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="aprendizado-finalizacao">
              O que aprendi / o que fica para 2027 (opcional)
            </Label>
            <Textarea
              id="aprendizado-finalizacao"
              value={aprendizado}
              onChange={(e) => setAprendizado(e.target.value)}
              placeholder="Uma frase honesta sobre o que funcionou, o que travou e o que você leva para o ano novo."
              rows={3}
            />
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Voltar sem finalizar
            </Button>
            <Button
              type="submit"
              disabled={finalizar.isPending || !valorValido}
              style={{ backgroundColor: "var(--color-blue)", color: "white" }}
              className="hover:opacity-90"
            >
              {finalizar.isPending ? "Finalizando…" : "Finalizar meta"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
