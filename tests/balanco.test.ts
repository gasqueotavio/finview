import { describe, expect, it } from "vitest";
import { classificar, descreverMes, mesesAoRedor, montarBalanco } from "@/modules/dashboard";

describe("classificar", () => {
  it("folga com 10% ou mais de sobra; apertado abaixo; negativo quando falta", () => {
    expect(classificar(5000, 4000)).toBe("folga");
    expect(classificar(5000, 4500)).toBe("folga"); // exatamente 10%
    expect(classificar(5000, 4501)).toBe("apertado");
    expect(classificar(5000, 5000)).toBe("apertado"); // zerou: sobrou 0%
    expect(classificar(5000, 5000.01)).toBe("negativo");
  });

  it("sem renda no mês não dá para julgar", () => {
    expect(classificar(0, 1200)).toBe("sem_renda");
    expect(classificar(0, 0)).toBe("sem_renda");
  });
});

describe("mesesAoRedor", () => {
  it("vira o ano nos dois sentidos", () => {
    expect(mesesAoRedor("2026-01", 2, 1)).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
    expect(mesesAoRedor("2026-12", 0, 2)).toEqual(["2026-12", "2027-01", "2027-02"]);
  });
});

describe("montarBalanco", () => {
  const entradas = new Map([
    ["2026-10", { total: 5000, estimado: false }],
    ["2026-11", { total: 5000, estimado: false }],
    ["2026-12", { total: 5200.5, estimado: true }],
  ]);
  const saidas = new Map([
    ["2026-10", { total: 3800 }],
    ["2026-11", { total: 5300.25 }],
    ["2026-12", { total: 4900 }],
    ["2027-01", { total: 800 }],
  ]);
  const balanco = montarBalanco(["2026-10", "2026-11", "2026-12", "2027-01"], entradas, saidas, "2026-12-01");

  it("calcula sobra, situação e o tempo de cada mês", () => {
    expect(balanco.map((m) => [m.mes, m.sobra, m.situacao, m.tempo])).toEqual([
      ["2026-10", 1200, "folga", "passado"],
      ["2026-11", -300.25, "negativo", "passado"],
      ["2026-12", 300.5, "apertado", "atual"],
      ["2027-01", -800, "sem_renda", "futuro"],
    ]);
    expect(balanco[2].estimado).toBe(true);
    expect(balanco[3].fracao).toBeNull();
  });

  it("descreve no tempo certo: fechou (passado) ou deve (atual/futuro)", () => {
    expect(descreverMes(balanco[0])).toEqual({ titulo: "Fechou no azul", frase: "Sobraram 24% do que entrou." });
    expect(descreverMes(balanco[1]).titulo).toBe("Fechou no vermelho");
    expect(descreverMes(balanco[2])).toEqual({
      titulo: "Mês apertado",
      frase: "Deve sobrar só 6% do que entra: pouca folga para um imprevisto.",
    });
    expect(descreverMes(balanco[3]).titulo).toBe("Sem renda cadastrada");
  });
});
