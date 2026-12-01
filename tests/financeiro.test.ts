import { describe, expect, it } from "vitest";
import {
  compararCotaUnica,
  dividirEmParcelas,
  parcelasParaQuitar,
  provisaoMensal,
  taxaImplicita,
  valorPresente,
} from "@/modules/compromissos/financeiro";

describe("Tabela Price", () => {
  it("valor presente de 12 parcelas de 1.000 a 1% a.m.", () => {
    expect(valorPresente(1000, 12, 0.01)).toBeCloseTo(11255.08, 2);
  });

  it("descobre a taxa embutida a partir do saldo, da parcela e do prazo", () => {
    expect(taxaImplicita(11255.08, 1000, 12)).toBeCloseTo(1, 3);
  });

  it("sem juros quando o saldo é igual à soma das parcelas", () => {
    expect(taxaImplicita(5000, 500, 10)).toBeNull();
  });

  it("calcula quantas parcelas faltam, com e sem juros", () => {
    expect(parcelasParaQuitar(11255.08, 1000, 1)).toBe(12);
    expect(parcelasParaQuitar(40000, 1200, 0)).toBe(34);
    expect(parcelasParaQuitar(40000, 1200, 1.2)).toBe(43);
  });

  it("não quita quando a parcela não cobre nem os juros do mês", () => {
    expect(parcelasParaQuitar(100000, 1000, 1.5)).toBeNull();
  });
});

describe("dividirEmParcelas", () => {
  it("os centavos que sobram vão para a 1ª parcela e a soma fecha", () => {
    const p = dividirEmParcelas(1000, 3, "2030-01-10");
    expect(p).toEqual([
      { data: "2030-01-10", valor: 333.34 },
      { data: "2030-02-10", valor: 333.33 },
      { data: "2030-03-10", valor: 333.33 },
    ]);
    expect(p.reduce((s, x) => s + x.valor * 100, 0)).toBe(100000);
  });

  it("dia 31 vira o último dia dos meses curtos", () => {
    expect(dividirEmParcelas(300, 3, "2031-01-31").map((p) => p.data)).toEqual(["2031-01-31", "2031-02-28", "2031-03-31"]);
  });

  it("valores quebrados não perdem centavo", () => {
    for (const [total, n] of [[1234.57, 7], [0.1, 3], [999.99, 12]] as const) {
      const soma = dividirEmParcelas(total, n, "2030-01-01").reduce((s, p) => s + Math.round(p.valor * 100), 0);
      expect(soma).toBe(Math.round(total * 100));
    }
  });
});

describe("compararCotaUnica", () => {
  const parcelas = dividirEmParcelas(1000, 10, "2030-02-10");

  it("cota única com desconto grande vale mais que deixar o dinheiro rendendo", () => {
    const r = compararCotaUnica({ data: "2030-02-10", valor: 900 }, parcelas, 10);
    expect(r.melhor).toBe("cota_unica");
    expect(r.economiaCotaUnica).toBeGreaterThan(0);
    expect(r.valorPresenteParcelado).toBeLessThan(1000);
  });

  it("sem desconto, parcelar é melhor quando o dinheiro rende", () => {
    expect(compararCotaUnica({ data: "2030-02-10", valor: 1000 }, parcelas, 10).melhor).toBe("parcelado");
  });

  it("sem rendimento, só o desconto decide; diferença menor que R$ 1 é empate", () => {
    expect(compararCotaUnica({ data: "2030-02-10", valor: 1000 }, parcelas, 0)).toMatchObject({ melhor: "empate", economiaCotaUnica: 0 });
    expect(compararCotaUnica({ data: "2030-02-10", valor: 999.5 }, parcelas, 0).melhor).toBe("empate");
  });
});

describe("provisaoMensal", () => {
  it("divide o total pelos meses até o vencimento, arredondando para cima", () => {
    expect(provisaoMensal(1000, "2030-01-15", "2030-04-10")).toEqual({ meses: 3, porMes: 333.34 });
  });

  it("vencimento no mesmo mês (ou já passado) conta como 1 mês", () => {
    expect(provisaoMensal(500, "2030-04-01", "2030-04-20")).toEqual({ meses: 1, porMes: 500 });
    expect(provisaoMensal(500, "2030-04-01", "2030-02-20")).toEqual({ meses: 1, porMes: 500 });
  });
});
