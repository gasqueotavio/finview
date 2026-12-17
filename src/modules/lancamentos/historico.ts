// Regras puras do histórico de lançamentos (sem banco), para a tela e para os testes.
import { z } from "zod";
import { somarMeses } from "@/shared/formato";
import { normalizarTexto } from "@/shared/texto";
import type { Lancamento } from "./dados";

export const SITUACOES_FILTRO = {
  aberto: "A pagar",
  atrasado: "Atrasadas",
  pago: "Pagas",
} as const;
export type SituacaoFiltro = keyof typeof SITUACOES_FILTRO;

export type FiltrosHistorico = {
  /** AAAA-MM-DD, inclusive. */
  de: string;
  /** AAAA-MM-DD, inclusive. */
  ate: string;
  /** Id da categoria, "sem" (sem categoria) ou null (todas). */
  categoria: string | null;
  situacao: SituacaoFiltro | null;
  texto: string;
};

type Parametros = Record<string, string | string[] | undefined>;

// Anos de 2000 a 2100: o zod aceita "0000-01-01", que o Postgres recusa (a página caía).
const data = z.iso.date().refine((d) => d >= "2000-01-01" && d <= "2100-12-31");
const primeiro = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function ultimoDiaDoMes(iso: string) {
  const [a, m] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
}

/** Padrão: os últimos 12 meses, até o fim do mês atual. */
export function periodoPadrao(hoje: string) {
  const inicioDoMes = `${hoje.slice(0, 7)}-01`;
  return { de: somarMeses(inicioDoMes, -11), ate: ultimoDiaDoMes(hoje) };
}

/** Lê os filtros da URL (?de=&ate=&categoria=&situacao=&q=). Valores inválidos viram o padrão. */
export function lerFiltros(params: Parametros, hoje: string): FiltrosHistorico {
  const padrao = periodoPadrao(hoje);
  let de = data.safeParse(primeiro(params.de)).data ?? padrao.de;
  let ate = data.safeParse(primeiro(params.ate)).data ?? padrao.ate;
  if (de > ate) [de, ate] = [ate, de];

  const categoria = primeiro(params.categoria);
  const situacao = primeiro(params.situacao);

  return {
    de,
    ate,
    categoria: categoria === "sem" || z.uuid().safeParse(categoria).success ? categoria! : null,
    // hasOwn, não `in`: "constructor" e afins existem no protótipo de qualquer objeto.
    situacao: situacao && Object.hasOwn(SITUACOES_FILTRO, situacao) ? (situacao as SituacaoFiltro) : null,
    texto: (primeiro(params.q) ?? "").trim().slice(0, 100),
  };
}

/** Todas as palavras buscadas aparecem na descrição ou na observação (sem diferenciar acentos e maiúsculas). */
export function combinaComTexto(l: Pick<Lancamento, "descricao" | "observacao">, texto: string) {
  const palavras = normalizarTexto(texto).split(" ").filter(Boolean);
  if (palavras.length === 0) return true;
  const alvo = normalizarTexto(`${l.descricao} ${l.observacao ?? ""}`);
  return palavras.every((p) => alvo.includes(p));
}

/** Quanto a conta pesa no mês: o valor pago, se já foi paga; senão, o previsto. */
export const valorEfetivo = (l: Pick<Lancamento, "situacao" | "valor" | "valorPago">) =>
  l.situacao === "pago" && l.valorPago !== null ? l.valorPago : l.valor;

/** Total por categoria ("sem" para as sem categoria). */
export function totaisPorCategoria(lancamentos: Lancamento[]) {
  const totais = new Map<string, number>();
  for (const l of lancamentos) {
    // Ajuste da fatura (juros, anuidade, estorno) não é gasto de uma categoria; um estorno
    // viraria "Sem categoria" negativo.
    if (l.ajusteFatura) continue;
    const chave = l.categoriaId ?? "sem";
    totais.set(chave, arredondar((totais.get(chave) ?? 0) + valorEfetivo(l)));
  }
  return totais;
}

/** Agrupa por mês de vencimento ("AAAA-MM"), mantendo a ordem recebida. */
export function agruparPorMes(lancamentos: Lancamento[]) {
  const grupos = new Map<string, Lancamento[]>();
  for (const l of lancamentos) {
    const mes = l.dataVencimento.slice(0, 7);
    grupos.set(mes, [...(grupos.get(mes) ?? []), l]);
  }
  return [...grupos.entries()].map(([mes, itens]) => ({
    mes,
    itens,
    total: arredondar(itens.reduce((s, l) => s + valorEfetivo(l), 0)),
  }));
}

const arredondar = (n: number) => Math.round(n * 100) / 100;
