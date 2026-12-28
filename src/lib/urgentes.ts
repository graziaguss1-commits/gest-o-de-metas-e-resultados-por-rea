export type UrgenteItem = {
  prazo: string | null;
  concluida: boolean;
  created_at: string;
};

const diaISO = (data: Date) =>
  `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(
    data.getDate(),
  ).padStart(2, "0")}`;

/** Prazo em palavras simples, para leitura rápida da lista de urgentes. */
export function prazoEmPalavras(
  prazo: string | null,
  hoje = new Date(),
): { texto: string; estado: "atrasado" | "hoje" | "amanha" | "futuro" | "sem-prazo" } {
  if (!prazo) return { texto: "sem prazo", estado: "sem-prazo" };
  const hojeISO = diaISO(hoje);
  const amanha = new Date(hoje);
  amanha.setDate(amanha.getDate() + 1);
  if (prazo < hojeISO) {
    const data = new Date(`${prazo}T12:00:00`).toLocaleDateString("pt-BR");
    return { texto: `atrasado, era ${data}`, estado: "atrasado" };
  }
  if (prazo === hojeISO) return { texto: "hoje", estado: "hoje" };
  if (prazo === diaISO(amanha)) return { texto: "amanhã", estado: "amanha" };
  return {
    texto: new Date(`${prazo}T12:00:00`).toLocaleDateString("pt-BR"),
    estado: "futuro",
  };
}

/** Abertos primeiro por prazo mais próximo, sem prazo por último. */
export function ordenarUrgentes<T extends UrgenteItem>(itens: T[]): T[] {
  return [...itens].sort((a, b) => {
    if (a.concluida !== b.concluida) return a.concluida ? 1 : -1;
    if (a.prazo && b.prazo && a.prazo !== b.prazo)
      return a.prazo.localeCompare(b.prazo);
    if (a.prazo && !b.prazo) return -1;
    if (!a.prazo && b.prazo) return 1;
    return b.created_at.localeCompare(a.created_at);
  });
}
