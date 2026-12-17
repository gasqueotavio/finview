import { describe, expect, it } from "vitest";
import { camposDaEdicao } from "@/modules/lancamentos/edicao";
import { lerFiltros } from "@/modules/lancamentos/historico";

describe("editar gasto avulso", () => {
  it("a pagar: valor e vencimento mudam normalmente", () => {
    expect(camposDaEdicao({ status: "pendente", valor: 100, valorPago: null, dataVencimento: "2026-11-10", dataPagamento: null }, { valor: 120, data: "2026-11-12" })).toEqual({
      valor: 120,
      data_vencimento: "2026-11-12",
    });
  });

  it("pago pelo valor e no dia previstos: os dois acompanham juntos", () => {
    expect(
      camposDaEdicao({ status: "pago", valor: 100, valorPago: 100, dataVencimento: "2026-11-10", dataPagamento: "2026-11-10" }, { valor: 110, data: "2026-11-11" }),
    ).toEqual({ valor_pago: 110, valor: 110, data_vencimento: "2026-11-11", data_pagamento: "2026-11-11" });
  });

  it("pago com multa em outro dia: só corrigir a descrição não apaga o previsto nem o dia do pagamento", () => {
    // O caso do QA: previsto R$ 100, pago R$ 105 em 15/11; o formulário volta com 105 e 10/11.
    const campos = camposDaEdicao(
      { status: "pago", valor: 100, valorPago: 105, dataVencimento: "2026-11-10", dataPagamento: "2026-11-15" },
      { valor: 105, data: "2026-11-10" },
    );
    expect(campos).toEqual({ valor_pago: 105, data_vencimento: "2026-11-10" });
    expect(campos).not.toHaveProperty("valor");
    expect(campos).not.toHaveProperty("data_pagamento");
  });
});

describe("filtros do histórico", () => {
  it("datas fora de 2000 a 2100 (que o Postgres recusa) viram o período padrão", () => {
    const f = lerFiltros({ de: "0000-01-01", ate: "9999-12-31" }, "2026-12-17");
    expect(f).toMatchObject({ de: "2026-01-01", ate: "2026-12-31" });
    expect(lerFiltros({ de: "2001-03-01" }, "2026-12-17").de).toBe("2001-03-01");
  });
});
