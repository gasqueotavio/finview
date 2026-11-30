import { describe, expect, it } from "vitest";
import { completarCentavos, mascararPorcentagem, mascararValor, normalizarValorColado } from "@/shared/formato";
import { paraNumero } from "@/shared/valores";

describe("máscara de valor enquanto digita", () => {
  it("coloca os pontos de milhar sozinha", () => {
    expect(mascararValor("3")).toBe("3");
    expect(mascararValor("3500")).toBe("3.500");
    expect(mascararValor("1234567")).toBe("1.234.567");
  });

  it("refaz os pontos quando um dígito entra ou sai no meio", () => {
    expect(mascararValor("3.5009")).toBe("35.009");
    expect(mascararValor("3.50")).toBe("350");
  });

  it("a vírgula abre os centavos, no máximo 2", () => {
    expect(mascararValor("3500,")).toBe("3.500,");
    expect(mascararValor("3500,5")).toBe("3.500,5");
    expect(mascararValor("3.500,509")).toBe("3.500,50");
  });

  it("só a primeira vírgula conta", () => {
    expect(mascararValor("3.500,00,")).toBe("3.500,00");
  });

  it("ignora letras, espaços e zeros à esquerda", () => {
    expect(mascararValor("R$ 0035a00")).toBe("3.500");
    expect(mascararValor(",5")).toBe("0,5");
    expect(mascararValor("")).toBe("");
  });

  it("recusa mais de 12 dígitos antes da vírgula (teto de numeric(14,2))", () => {
    expect(mascararValor("999999999999")).toBe("999.999.999.999");
    expect(mascararValor("9999999999999")).toBeNull();
    expect(mascararValor("999999999999,99")).toBe("999.999.999.999,99");
  });
});

describe("ao sair do campo", () => {
  it("completa os centavos", () => {
    expect(completarCentavos("3.500")).toBe("3.500,00");
    expect(completarCentavos("3.500,")).toBe("3.500,00");
    expect(completarCentavos("3.500,5")).toBe("3.500,50");
    expect(completarCentavos("")).toBe("");
  });
});

describe("valor colado", () => {
  it("aceita o formato brasileiro e o ponto decimal de planilhas", () => {
    expect(mascararValor(normalizarValorColado("R$ 3.500,50"))).toBe("3.500,50");
    expect(mascararValor(normalizarValorColado("3500.50"))).toBe("3.500,50");
    expect(mascararValor(normalizarValorColado("3.500"))).toBe("3.500");
  });
});

describe("o servidor entende o que a máscara produz", () => {
  it.each([
    ["3.500,00", 3500],
    ["1.234.567,89", 1234567.89],
    ["0,50", 0.5],
    ["999.999.999.999,99", 999999999999.99],
  ])("%s → %d", (texto, numero) => {
    expect(paraNumero(texto)).toBe(numero);
  });
});

describe("mascararPorcentagem", () => {
  it("aceita vírgula ou ponto e limita as casas", () => {
    expect(mascararPorcentagem("1,49")).toBe("1,49");
    expect(mascararPorcentagem("1.49")).toBe("1,49");
    expect(mascararPorcentagem("0,87351")).toBe("0,8735");
    expect(mascararPorcentagem("12345")).toBe("123");
  });

  it("tira letras, %, espaços e vírgulas a mais", () => {
    expect(mascararPorcentagem("1,99% a.m.")).toBe("1,99");
    expect(mascararPorcentagem("10,5,3")).toBe("10,53");
    expect(mascararPorcentagem("abc")).toBe("");
  });

  it("vírgula sozinha vira 0, e zeros à esquerda saem", () => {
    expect(mascararPorcentagem(",5")).toBe("0,5");
    expect(mascararPorcentagem("007")).toBe("7");
    expect(mascararPorcentagem("0")).toBe("0");
    expect(mascararPorcentagem("0,")).toBe("0,");
  });
});
