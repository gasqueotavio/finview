// Agrupa os gastos no cartão em faturas (mesmo cartão + mesmo vencimento). Puro: serve à
// tela e aos testes. A fatura não existe no banco; é este agrupamento.
import type { Lancamento } from "./dados";

export type Fatura = {
  /** `${cartaoId}:${vencimento}` */
  chave: string;
  cartaoId: string;
  vencimento: string;
  itens: Lancamento[];
  /** O que falta pagar (itens pendentes ou atrasados). */
  totalPendente: number;
  /** Quanto saiu da conta (itens pagos, ajuste incluído). */
  totalPago: number;
  /** atrasado > pendente > pago: basta um item em aberto para a fatura estar em aberto. */
  situacao: "atrasado" | "pendente" | "pago";
};

const arredondar = (n: number) => Math.round(n * 100) / 100;

export function agruparFaturas(lancamentos: Lancamento[]): { soltos: Lancamento[]; faturas: Fatura[] } {
  const soltos: Lancamento[] = [];
  const porChave = new Map<string, Lancamento[]>();

  for (const l of lancamentos) {
    if (!l.cartaoId) {
      soltos.push(l);
      continue;
    }
    const chave = `${l.cartaoId}:${l.dataVencimento}`;
    porChave.set(chave, [...(porChave.get(chave) ?? []), l]);
  }

  const faturas = [...porChave.entries()].map(([chave, itens]): Fatura => {
    const abertos = itens.filter((l) => l.situacao === "pendente" || l.situacao === "atrasado");
    const pagos = itens.filter((l) => l.situacao === "pago");
    return {
      chave,
      cartaoId: itens[0].cartaoId!,
      vencimento: itens[0].dataVencimento,
      // Ajuste por último; o resto pela data da compra.
      itens: [...itens].sort(
        (a, b) => Number(a.ajusteFatura) - Number(b.ajusteFatura) || (a.dataCompra ?? a.dataVencimento).localeCompare(b.dataCompra ?? b.dataVencimento),
      ),
      totalPendente: arredondar(abertos.reduce((s, l) => s + l.valor, 0)),
      totalPago: arredondar(pagos.reduce((s, l) => s + (l.valorPago ?? l.valor), 0)),
      situacao: abertos.some((l) => l.situacao === "atrasado") ? "atrasado" : abertos.length > 0 ? "pendente" : "pago",
    };
  });

  return { soltos, faturas };
}
