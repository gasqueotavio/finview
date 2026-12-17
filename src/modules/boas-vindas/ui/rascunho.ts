import { paraNumero } from "@/shared/valores";
import type { CompromissoInicial, DadosBoasVindas, RendaInicial } from "../validacoes";

// O que a pessoa vai preenchendo no navegador. Só vira dado no banco no fim, ao confirmar o resumo.

export type RendaRascunho = { id: string; descricao: string; valor: string; dia: string; variavel: boolean };

export type TipoInicial = CompromissoInicial["tipo"];

export type CompromissoRascunho = {
  id: string;
  modelo?: string;
  descricao: string;
  valor: string;
  dia: string;
  tipo: TipoInicial;
  variavel: boolean;
  parcelaAtual: string;
  totalParcelas: string;
};

/**
 * O assistente chama antes de avançar: se a pessoa preencheu um item e não clicou em
 * "Adicionar", o passo adiciona (ou mostra o erro e devolve false para não avançar).
 */
export type ControlePasso = { antesDeAvancar: () => boolean };

export type Notificacoes = "ativadas" | "depois" | null;

export type Rascunho = {
  moeda: string | null;
  rendas: RendaRascunho[];
  compromissos: CompromissoRascunho[];
  notificacoes: Notificacoes;
  aceite: boolean;
};

export const NOMES_TIPO: Record<TipoInicial, string> = {
  fixo: "Conta fixa",
  assinatura: "Assinatura",
  parcelamento: "Parcelamento",
};

export function novoId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random());
}

/** Valor da máscara ("3.500,00") em número, para os totais do resumo. */
export function numero(valor: string) {
  const n = paraNumero(valor);
  return Number.isFinite(n) ? n : 0;
}

export const paraRenda = (r: RendaRascunho): RendaInicial => ({
  descricao: r.descricao,
  valor: r.valor,
  dia: r.dia,
  variavel: r.variavel,
});

export const paraCompromisso = (c: CompromissoRascunho): CompromissoInicial => ({
  modelo: c.modelo,
  descricao: c.descricao,
  valor: c.valor,
  dia: c.dia,
  tipo: c.tipo,
  variavel: c.variavel,
  ...(c.tipo === "parcelamento" && {
    parcelaAtual: c.parcelaAtual || "1",
    totalParcelas: c.totalParcelas || undefined,
  }),
});

export function paraEnvio(r: Rascunho): DadosBoasVindas {
  return {
    moeda: r.moeda ?? "",
    rendas: r.rendas.map(paraRenda),
    compromissos: r.compromissos.map(paraCompromisso),
    aceite: r.aceite as true,
  };
}

/** Primeiro erro de cada campo de um safeParse, para mostrar embaixo do campo. */
export function errosPorCampo(issues: { path: PropertyKey[]; message: string }[]) {
  const erros: Record<string, string> = {};
  for (const i of issues) {
    const campo = String(i.path[0] ?? "");
    erros[campo] ??= i.message;
  }
  return erros;
}
