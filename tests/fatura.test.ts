import { describe, expect, it } from "vitest";
import { faturaAberta, faturaDaCompra, fechamentoDaFatura, proximoVencimento, vencimentoDaCompra } from "@/modules/cartoes/fatura";

const FECHA_3_VENCE_10 = { diaFechamento: 3, diaVencimento: 10 };
const FECHA_25_VENCE_5 = { diaFechamento: 25, diaVencimento: 5 };

describe("faturaDaCompra", () => {
  it("compra antes do fechamento entra na fatura do mês", () => {
    expect(faturaDaCompra("2026-11-02", FECHA_3_VENCE_10)).toEqual({ fechamento: "2026-11-03", vencimento: "2026-11-10" });
  });

  it("compra no dia do fechamento ou depois vai para a próxima", () => {
    expect(vencimentoDaCompra("2026-11-03", FECHA_3_VENCE_10)).toBe("2026-12-10");
    expect(vencimentoDaCompra("2026-11-30", FECHA_3_VENCE_10)).toBe("2026-12-10");
  });

  it("vencimento no mês seguinte ao fechamento (fecha 25, vence 5)", () => {
    expect(faturaDaCompra("2026-11-10", FECHA_25_VENCE_5)).toEqual({ fechamento: "2026-11-25", vencimento: "2026-12-05" });
    expect(vencimentoDaCompra("2026-11-25", FECHA_25_VENCE_5)).toBe("2027-01-05");
  });

  it("vira o ano", () => {
    expect(vencimentoDaCompra("2026-12-20", FECHA_3_VENCE_10)).toBe("2027-01-10");
    expect(vencimentoDaCompra("2026-12-28", FECHA_25_VENCE_5)).toBe("2027-02-05");
  });

  it("dia que não existe no mês vira o último dia", () => {
    const fecha31Vence8 = { diaFechamento: 31, diaVencimento: 8 };
    // Fevereiro fecha no dia 28: compra em 28/02 já é da próxima fatura.
    expect(faturaDaCompra("2026-02-27", fecha31Vence8)).toEqual({ fechamento: "2026-02-28", vencimento: "2026-03-08" });
    expect(faturaDaCompra("2026-02-28", fecha31Vence8)).toEqual({ fechamento: "2026-03-31", vencimento: "2026-04-08" });
    expect(vencimentoDaCompra("2026-01-05", { diaFechamento: 20, diaVencimento: 30 })).toBe("2026-01-30");
    expect(vencimentoDaCompra("2026-02-05", { diaFechamento: 20, diaVencimento: 30 })).toBe("2026-02-28");
  });
});

describe("fechamentoDaFatura", () => {
  it("é o inverso de faturaDaCompra", () => {
    for (const [data, dias] of [
      ["2026-11-02", FECHA_3_VENCE_10],
      ["2026-11-10", FECHA_25_VENCE_5],
      ["2026-12-28", FECHA_25_VENCE_5],
    ] as const) {
      const f = faturaDaCompra(data, dias);
      expect(fechamentoDaFatura(f.vencimento, dias)).toBe(f.fechamento);
    }
  });

  it("diz se a fatura ainda está aberta", () => {
    expect(faturaAberta("2026-12-10", FECHA_3_VENCE_10, "2026-11-30")).toBe(true);
    expect(faturaAberta("2026-12-10", FECHA_3_VENCE_10, "2026-12-03")).toBe(false);
  });
});

describe("proximoVencimento", () => {
  it("vence ainda este mês (ou hoje)", () => {
    expect(proximoVencimento("2026-12-01", { diaVencimento: 10 })).toBe("2026-12-10");
    expect(proximoVencimento("2026-12-10", { diaVencimento: 10 })).toBe("2026-12-10");
  });
  it("já passou: vai para o mês seguinte, virando o ano", () => {
    expect(proximoVencimento("2026-12-11", { diaVencimento: 10 })).toBe("2027-01-10");
  });
  it("dia que não existe no mês vira o último dia", () => {
    expect(proximoVencimento("2027-02-01", { diaVencimento: 31 })).toBe("2027-02-28");
  });
});
