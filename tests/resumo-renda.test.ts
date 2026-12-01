import { describe, expect, it } from "vitest";
import type { Recebimento } from "@/modules/renda/dominio";
import { resumirRenda } from "@/modules/renda/dominio";

const base: Recebimento = {
  id: "x",
  rendaId: null,
  descricao: "Salário",
  valor: 0,
  valorEstimado: false,
  dataPrevista: "2026-11-05",
  dataRecebimento: null,
  valorRecebido: null,
};

describe("resumo da renda do mês", () => {
  it("sem entradas, tudo zero", () => {
    expect(resumirRenda([])).toEqual({ previsto: 0, recebido: 0, aReceber: 0, temEstimativa: false });
  });

  it("o recebido conta pelo valor real, o pendente pelo previsto", () => {
    const resumo = resumirRenda([
      { ...base, valor: 5000, dataRecebimento: "2026-11-05", valorRecebido: 5120.5 },
      { ...base, valor: 800 },
    ]);
    expect(resumo).toEqual({ previsto: 5920.5, recebido: 5120.5, aReceber: 800, temEstimativa: false });
  });

  it("soma em centavos, sem erro de ponto flutuante", () => {
    const resumo = resumirRenda([{ ...base, valor: 0.1 }, { ...base, valor: 0.2 }]);
    expect(resumo.previsto).toBe(0.3);
  });

  it("avisa quando há estimativa ainda não confirmada", () => {
    expect(resumirRenda([{ ...base, valor: 1500, valorEstimado: true }]).temEstimativa).toBe(true);
    // Depois de recebido, o valor deixa de ser estimativa.
    expect(
      resumirRenda([{ ...base, valor: 1500, valorEstimado: true, dataRecebimento: "2026-11-05", valorRecebido: 1400 }]).temEstimativa,
    ).toBe(false);
  });
});
