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
import { DiasSemanaPicker } from "@/components/planos/DiasSemanaPicker";
import { useBloquearHorario } from "@/hooks/useCompromissos";
import { diaISO } from "@/lib/agenda";
import { primeirasDatas } from "@/lib/bloqueio";

export function BloquearHorarioModal({
  open,
  onOpenChange,
  dataInicial,
}: {
  open: boolean;
  onOpenChange: (aberto: boolean) => void;
  dataInicial: string;
}) {
  const bloquear = useBloquearHorario();
  const [nome, setNome] = useState("");
  const [data, setData] = useState(dataInicial);
  const [inicio, setInicio] = useState("11:00");
  const [fim, setFim] = useState("12:00");
  const [repetir, setRepetir] = useState(false);
  const [dias, setDias] = useState<number[] | null>(null);
  const [ate, setAte] = useState("");

  useEffect(() => {
    if (!open) return;
    setData(dataInicial);
    setRepetir(false);
  }, [open, dataInicial]);

  const alternarRepetir = (valor: boolean) => {
    setRepetir(valor);
    if (!valor || !data) return;
    setDias([diaISO(new Date(`${data}T12:00:00`))]);
    setAte(`${data.slice(0, 4)}-12-31`);
  };

  const salvar = async (event: FormEvent) => {
    event.preventDefault();
    if (fim <= inicio) return toast.error("O fim precisa ser depois do início.");
    if (repetir && !dias?.length) return toast.error("Escolha pelo menos um dia da semana.");
    if (repetir && ate < data) return toast.error("A data final precisa ser depois da primeira.");
    const datas = repetir
      ? primeirasDatas(data, dias ?? []).filter((d) => d <= ate)
      : [data];
    if (!datas.length) return toast.error("Nenhum dia escolhido cai antes da data final.");
    try {
      await bloquear.mutateAsync({
        nome: nome.trim() || "Horário bloqueado",
        datas,
        inicio,
        fim,
        repetirAte: repetir ? ate : null,
      });
      toast.success("Horário bloqueado.");
      setNome("");
      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Não foi possível bloquear o horário.",
      );
    }
  };

  const campo = "mt-1 h-11 text-[12px] sm:h-9 md:text-[12px]";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto [font-family:Manrope,system-ui,sans-serif] [--ring:22_24%_39%] sm:max-w-[460px] [&_label]:text-[12px]">
        <DialogHeader>
          <DialogTitle>Bloquear horário</DialogTitle>
          <DialogDescription>
            Reserva o tempo na agenda. Não conta como tarefa nem manda lembrete.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={salvar} className="space-y-3">
          <div>
            <Label htmlFor="bloqueio-nome">Motivo (opcional)</Label>
            <Input
              id="bloqueio-nome"
              className={campo}
              value={nome}
              maxLength={80}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Cobrir enfermagem"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="bloqueio-data">{repetir ? "A partir de" : "Dia"}</Label>
              <Input id="bloqueio-data" type="date" required className={campo} value={data} onChange={(e) => setData(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="bloqueio-inicio">Início</Label>
              <Input id="bloqueio-inicio" type="time" required className={campo} value={inicio} onChange={(e) => setInicio(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="bloqueio-fim">Fim</Label>
              <Input id="bloqueio-fim" type="time" required className={campo} value={fim} onChange={(e) => setFim(e.target.value)} />
            </div>
          </div>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold sm:min-h-9">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#7A5C4D]"
              checked={repetir}
              onChange={(e) => alternarRepetir(e.target.checked)}
            />
            Repetir toda semana
          </label>
          {repetir && (
            <div className="space-y-3 rounded-[12px] bg-[#F7F7F8] p-3">
              <DiasSemanaPicker value={dias} onChange={setDias} />
              <div>
                <Label htmlFor="bloqueio-ate">Repetir até</Label>
                <Input id="bloqueio-ate" type="date" required min={data} className={`${campo} sm:max-w-[180px]`} value={ate} onChange={(e) => setAte(e.target.value)} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" className="calendario-primary" disabled={bloquear.isPending}>
              {bloquear.isPending ? "Salvando" : "Bloquear"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
