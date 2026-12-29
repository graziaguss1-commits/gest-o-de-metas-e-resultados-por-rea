import { useMemo } from "react";
import { AlertTriangle } from "lucide-react";
import { useAgendamentos } from "@/hooks/useAgendamentos";
import { useActions } from "@/hooks/useActions";
import { useCompromissos } from "@/hooks/useCompromissos";
import { useGoogleBusyBlocks } from "@/hooks/useGoogleCalendar";
import { useAppSettings } from "@/hooks/useAppSettings";
import { capacidadeDoDia, formatTotalHoras, totalSemana } from "@/lib/agenda";
import { capacidadePlanejavel } from "@/lib/capacidade";
import { ehBloqueio } from "@/lib/bloqueio";

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function inicioDaSemana(base = new Date()) {
  const d = new Date(base);
  const day = d.getDay();
  d.setDate(d.getDate() - day + (day === 0 ? -6 : 1));
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Tempo planejado por dia e na semana, incluindo prioridades avulsas. */
export function CapacidadeSemana({ inicioSemana }: { inicioSemana?: string }) {
  const { data: settings } = useAppSettings();
  const { data: actions = [] } = useActions();
  const dias = useMemo(() => {
    const start = inicioSemana
      ? new Date(`${inicioSemana}T12:00:00`)
      : inicioDaSemana();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      return d;
    });
  }, [inicioSemana]);
  const { data: agendamentos = [] } = useAgendamentos(iso(dias[0]), iso(dias[6]));
  const { data: compromissos = [] } = useCompromissos(iso(dias[0]), iso(dias[6]));
  const { data: googleBusy = [] } = useGoogleBusyBlocks(iso(dias[0]), iso(dias[6]));
  // Folga de 30%: planeja-se 70% da capacidade diária configurada.
  const capacidadeConfigurada = settings?.capacidade_diaria_minutos ?? 480;
  const capacidade = capacidadePlanejavel(capacidadeConfigurada);

  const minutosAvulsos = (data: string) =>
    actions
      .filter((action) => action.data_agendada === data)
      .reduce((total, action) => total + (action.duracao_minutos ?? 0), 0);

  const minutosCompromissos = (data: string) =>
    compromissos
      .filter((compromisso) => compromisso.data === data && !ehBloqueio(compromisso))
      .reduce((total, compromisso) => {
        const [hi, mi] = compromisso.hora_inicio.split(":").map(Number);
        const [hf, mf] = compromisso.hora_fim.split(":").map(Number);
        return total + (hf * 60 + mf - hi * 60 - mi);
      }, 0);

  const minutosGoogle = (data: string) =>
    googleBusy
      .filter((block) => block.data === data)
      .reduce((total, block) => {
        const [hi, mi] = block.hora_inicio.split(":").map(Number);
        const [hf, mf] = block.hora_fim.split(":").map(Number);
        return total + (hf * 60 + mf - hi * 60 - mi);
      }, 0);

  const capacidadeCompleta = (data: string) => {
    const base = capacidadeDoDia(data, agendamentos, capacidade);
    const planejado =
      base.planejado +
      minutosAvulsos(data) +
      minutosCompromissos(data) +
      minutosGoogle(data);
    return {
      ...base,
      planejado,
      disponivel: Math.max(0, capacidade - planejado),
      sobrecarga: planejado > capacidade,
    };
  };

  const semana =
    totalSemana(dias.map(iso), agendamentos) +
    dias.reduce(
      (total, dia) =>
        total +
        minutosAvulsos(iso(dia)) +
        minutosCompromissos(iso(dia)) +
        minutosGoogle(iso(dia)),
      0,
    );
  const sobrecarregados = dias
    .map((d) => capacidadeCompleta(iso(d)))
    .filter((c) => c.sobrecarga);

  return (
    <div>
      <p className="mb-3 text-[12px] leading-relaxed text-[#4A4A50]">
        Em cada dia cabem{" "}
        <strong className="text-[#1C1C1E]">
          {formatTotalHoras(capacidade)}
        </strong>{" "}
        planejadas (70% de {formatTotalHoras(capacidadeConfigurada)}). O traço
        marca esse limite. Passou do traço, mova alguma coisa. Na semana são{" "}
        {formatTotalHoras(semana)} planejadas.
      </p>

      <div>
        {dias.map((d) => {
          const cap = capacidadeCompleta(iso(d));
          const pct = Math.min(
            100,
            Math.round(
              (cap.planejado / Math.max(1, capacidadeConfigurada)) * 100,
            ),
          );
          const passou = cap.planejado - capacidade;
          const diaLabel = d
            .toLocaleDateString("pt-BR", { weekday: "long" })
            .replace("-feira", "");
          return (
            <div
              key={iso(d)}
              className="flex flex-wrap items-center gap-x-3.5 gap-y-2 border-t border-[rgba(20,20,24,0.09)] py-3.5"
            >
              <div className="w-[110px] shrink-0 text-[12px] font-bold capitalize">
                {diaLabel} {d.getDate()}
              </div>
              <div
                className="relative h-2.5 min-w-[180px] flex-1 rounded-[10px] bg-[rgba(20,20,24,0.08)]"
                role="progressbar"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Tempo planejado em ${diaLabel}`}
              >
                <div
                  className="h-2.5 rounded-[10px]"
                  style={{
                    width: `${pct}%`,
                    background: cap.sobrecarga
                      ? "#6D5043"
                      : "linear-gradient(135deg,#8B6B5B,#6D5043)",
                  }}
                />
                <span
                  aria-hidden="true"
                  className="absolute -top-1 h-[18px] w-0.5 bg-[#1C1C1E]"
                  style={{ left: "70%" }}
                />
              </div>
              <div className="semana-mono w-14 shrink-0 text-right text-[12px]">
                {formatTotalHoras(cap.planejado)}
              </div>
              <div
                className={`w-[120px] shrink-0 text-right text-[12px] font-bold ${
                  cap.sobrecarga ? "text-[#76574A]" : "text-[#66666D]"
                }`}
              >
                {cap.sobrecarga
                  ? `Passou ${formatTotalHoras(passou)}`
                  : `Sobram ${formatTotalHoras(cap.disponivel)}`}
              </div>
            </div>
          );
        })}
      </div>

      {sobrecarregados.length > 0 && (
        <div className="mt-4 flex items-start gap-2 rounded-[16px] bg-[#F7ECE5] px-5 py-[18px] text-[12px] leading-relaxed text-[#76574A]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>Olhe o dia que passou primeiro:</strong>{" "}
            {sobrecarregados.length === 1
              ? "1 dia está"
              : `${sobrecarregados.length} dias estão`}{" "}
            acima dos 70%. Reagende ou reduza ações para o tempo caber na
            agenda.
          </span>
        </div>
      )}
    </div>
  );
}
