import { describe, expect, it } from "vitest";
import type { Lancamento } from "@/modules/lancamentos";
import { agruparFaturas } from "@/modules/lancamentos/faturas";

const NUBANK = "aaaaaaaa-0000-4000-8000-000000000001";
const ITAU = "aaaaaaaa-0000-4000-8000-000000000002";

function lancamento(parcial: Partial<Lancamento>): Lancamento {
  return {
    id: crypto.randomUUID(),
    tipo: "avulso",
    compromissoId: null,
    categoriaId: null,
    descricao: "Gasto",
    observacao: null,
    valor: 100,
    valorEstimado: false,
    valorPago: null,
    dataVencimento: "2026-12-10",
    dataPagamento: null,
    numeroParcela: null,
    totalParcelas: null,
    anoReferencia: null,
    situacao: "pendente",
    codigoPagamento: null,
    comprovantes: [],
    cartaoId: null,
    dataCompra: null,
    ajusteFatura: false,
    ...parcial,
  };
}

describe("agruparFaturas", () => {
  it("separa as contas soltas e junta os gastos de cada cartão por vencimento", () => {
    const { soltos, faturas } = agruparFaturas([
      lancamento({ descricao: "Aluguel" }),
      lancamento({ cartaoId: NUBANK, valor: 50, dataCompra: "2026-11-20" }),
      lancamento({ cartaoId: NUBANK, valor: 30.1, dataCompra: "2026-11-05" }),
      lancamento({ cartaoId: NUBANK, valor: 99, dataVencimento: "2027-01-10" }),
      lancamento({ cartaoId: ITAU, valor: 10 }),
    ]);

    expect(soltos.map((l) => l.descricao)).toEqual(["Aluguel"]);
    expect(faturas.map((f) => [f.chave, f.itens.length, f.totalPendente])).toEqual([
      [`${NUBANK}:2026-12-10`, 2, 80.1],
      [`${NUBANK}:2027-01-10`, 1, 99],
      [`${ITAU}:2026-12-10`, 1, 10],
    ]);
    // Itens pela data da compra.
    expect(faturas[0].itens.map((l) => l.dataCompra)).toEqual(["2026-11-05", "2026-11-20"]);
  });

  it("a fatura está em aberto enquanto houver item a pagar, e atrasada se algum atrasou", () => {
    const paga = agruparFaturas([
      lancamento({ cartaoId: NUBANK, situacao: "pago", valorPago: 100 }),
      lancamento({ cartaoId: NUBANK, situacao: "pago", valorPago: 12.5, valor: 12.5, ajusteFatura: true }),
    ]).faturas[0];
    expect(paga).toMatchObject({ situacao: "pago", totalPago: 112.5, totalPendente: 0 });
    // Ajuste por último.
    expect(paga.itens.at(-1)?.ajusteFatura).toBe(true);

    const atrasada = agruparFaturas([
      lancamento({ cartaoId: NUBANK, situacao: "atrasado" }),
      lancamento({ cartaoId: NUBANK, situacao: "pago", valorPago: 100 }),
    ]).faturas[0];
    expect(atrasada).toMatchObject({ situacao: "atrasado", totalPendente: 100, totalPago: 100 });
  });
});
