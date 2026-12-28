/**
 * Fase 2 da simplificação: Semana, Revisão e cadastro de meta.
 *
 * Funções puras, sem banco e sem texto pessoal. A tela monta a leitura;
 * aqui ficam só as regras que precisam de teste.
 */

export type ItemFilaSemana = {
  id: string;
  descricao: string;
  impacto: number;
  esforco: number;
};

/**
 * Fila da semana dentro de cada âncora: maior impacto e menor esforço
 * primeiro. Empate mantém a ordem original, para a fila não pular
 * sozinha entre uma abertura e outra da tela.
 */
export function ordenarFilaSemana<T extends ItemFilaSemana>(itens: T[]): T[] {
  return itens
    .map((item, indice) => ({ item, indice }))
    .sort((a, b) => {
      const prioridade = (x: ItemFilaSemana) =>
        x.impacto >= 6 && x.esforco <= 5 ? 0 : 1;
      return (
        prioridade(a.item) - prioridade(b.item) ||
        b.item.impacto - a.item.impacto ||
        a.item.esforco - b.item.esforco ||
        a.indice - b.indice
      );
    })
    .map(({ item }) => item);
}

export type LeituraRevisao = {
  /** Blocos cumpridos na semana, em percentual de 0 a 100, ou null sem base. */
  cumprimentoPct: number | null;
  /** Blocos que ficaram para trás. */
  perdidos: number;
  /** Metas com movimento de resultado lançado na semana. */
  metasComMovimento: number;
  /** Rotina com menor cumprimento na semana, quando existe. */
  rotinaMaisFraca: string | null;
};

/**
 * Um único próximo ajuste, nunca uma lista. A ordem é proposital:
 * primeiro execução quebrada, depois resultado parado, por fim manter.
 */
export function proximoAjusteRevisao(leitura: LeituraRevisao): string {
  if (leitura.cumprimentoPct != null && leitura.cumprimentoPct < 50) {
    return leitura.rotinaMaisFraca
      ? `Reduzir a semana e proteger primeiro: ${leitura.rotinaMaisFraca}.`
      : "Reduzir a quantidade de blocos da próxima semana e proteger a tarefa-mestra de cada dia.";
  }
  if (leitura.perdidos > 0 && leitura.rotinaMaisFraca) {
    return `Ajustar a âncora ou delegar o que compete com: ${leitura.rotinaMaisFraca}.`;
  }
  if (leitura.metasComMovimento === 0) {
    return "Lançar o resultado das metas nesta semana, para a revisão enxergar o que andou.";
  }
  return "Manter as âncoras e a fila. O ritmo da semana sustenta o resultado.";
}

/**
 * Descrição da meta montada a partir das 4 perguntas do cadastro.
 * A ação semanal entra com o marcador que o card já sabe ler, e o
 * contexto livre continua depois, sem apagar o que ela escreveu.
 */
export function montarDescricaoMeta(acaoSemanal: string, contexto: string): string | null {
  const acao = acaoSemanal.trim();
  const resto = contexto.trim();
  const partes: string[] = [];
  if (acao) partes.push(`Ação semanal sob meu controle: ${acao}`);
  if (resto) partes.push(resto);
  return partes.length ? partes.join("\n") : null;
}

/** Separa a ação semanal do restante da descrição, para editar sem duplicar. */
export function separarDescricaoMeta(descricao: string | null | undefined): {
  acaoSemanal: string;
  contexto: string;
} {
  const texto = (descricao ?? "").trim();
  const linhas = texto.split("\n");
  const indice = linhas.findIndex((linha) =>
    /^ação semanal( sob (seu|meu) controle)?\s*[:-]/i.test(linha.trim()),
  );
  if (indice < 0) return { acaoSemanal: "", contexto: texto };
  const acaoSemanal = linhas[indice]
    .trim()
    .replace(/^ação semanal( sob (seu|meu) controle)?\s*[:-]\s*/i, "")
    .trim();
  const contexto = linhas
    .filter((_, i) => i !== indice)
    .join("\n")
    .trim();
  return { acaoSemanal, contexto };
}
