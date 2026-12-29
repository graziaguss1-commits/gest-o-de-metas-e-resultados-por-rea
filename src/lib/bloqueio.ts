/**
 * Horário bloqueado: tempo reservado que não é tarefa nem compromisso.
 *
 * Mora na tabela de compromissos com esta área, porque precisa das mesmas
 * coisas: repetir, impedir agendamento em cima e ir para o Google. O que
 * muda é a leitura: não se conclui, não vira pendência e não conta como
 * tempo planejado.
 */
export const AREA_BLOQUEIO = "Bloqueio";

export const ehBloqueio = (item: { area?: string | null }) =>
  item.area === AREA_BLOQUEIO;

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Primeira data de cada dia da semana escolhido (1 = segunda), a partir de `desde`. */
export function primeirasDatas(desde: string, diasSemana: number[]): string[] {
  const inicio = new Date(`${desde}T12:00:00`);
  const diaInicial = inicio.getDay() || 7;
  return [...new Set(diasSemana)]
    .map((dia) => {
      const data = new Date(inicio);
      data.setDate(data.getDate() + ((dia - diaInicial + 7) % 7));
      return iso(data);
    })
    .sort();
}
