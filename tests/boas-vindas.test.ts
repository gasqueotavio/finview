import { describe, expect, it } from "vitest";
import { diaNoMes, jaPassou } from "@/modules/boas-vindas/datas";
import { descricoesRepetidas, normalizarDescricao } from "@/modules/boas-vindas/duplicadas";
import { boasVindasSchema } from "@/modules/boas-vindas/validacoes";
import { cadastroSchema } from "@/modules/auth/validacoes";
import { montarMensagem } from "@/modules/notificacoes/mensagem";
import { formatarMoeda } from "@/shared/formato";
import { buscarMoedas, moedaValida, nomeDaMoeda, simboloDaMoeda } from "@/shared/moeda";

describe("datas da configuração inicial", () => {
  it("põe o dia no mês de hoje e ajusta 29 a 31 nos meses curtos", () => {
    expect(diaNoMes("2026-12-17", 5)).toBe("2026-12-05");
    expect(diaNoMes("2027-02-10", 31)).toBe("2027-02-28");
    expect(diaNoMes("2028-02-10", 30)).toBe("2028-02-29");
  });

  it("dia antes de hoje já passou; hoje e depois, não", () => {
    expect(jaPassou("2026-12-17", 16)).toBe(true);
    expect(jaPassou("2026-12-17", 17)).toBe(false);
    expect(jaPassou("2026-12-17", 31)).toBe(false);
  });
});

const valido = {
  moeda: "EUR",
  rendas: [{ descricao: "Salário", valor: "3.500,00", dia: "5", variavel: false }],
  compromissos: [
    { descricao: "Aluguel", valor: "1.200,00", dia: "10", tipo: "fixo" as const, variavel: false },
    { descricao: "Notebook", valor: "300,00", dia: "15", tipo: "parcelamento" as const, variavel: false, parcelaAtual: "3", totalParcelas: "10" },
  ],
  aceite: true as const,
};

describe("dados das boas-vindas", () => {
  it("aceita o resumo completo e converte valores e dias", () => {
    const d = boasVindasSchema.parse(valido);
    expect(d.rendas[0]).toMatchObject({ valor: 3500, dia: 5 });
    expect(d.compromissos[1]).toMatchObject({ valor: 300, parcelaAtual: 3, totalParcelas: 10 });
  });

  it("aceita sem renda e sem contas (a pessoa pulou)", () => {
    expect(boasVindasSchema.safeParse({ ...valido, rendas: [], compromissos: [] }).success).toBe(true);
  });

  it("exige o aceite dos termos", () => {
    expect(boasVindasSchema.safeParse({ ...valido, aceite: false }).success).toBe(false);
  });

  it("recusa moeda que não existe ou fora do código ISO", () => {
    for (const moeda of ["", "XYZ", "real", "eur"]) {
      expect(boasVindasSchema.safeParse({ ...valido, moeda }).success).toBe(false);
    }
  });

  it("parcelamento precisa do total, e a parcela do mês não passa dele", () => {
    const base = valido.compromissos[1];
    const semTotal = { ...valido, compromissos: [{ ...base, totalParcelas: undefined }] };
    const passou = { ...valido, compromissos: [{ ...base, parcelaAtual: "11" }] };
    expect(boasVindasSchema.safeParse(semTotal).success).toBe(false);
    expect(boasVindasSchema.safeParse(passou).success).toBe(false);
  });

  it("recusa dia fora de 1 a 31 e valor zero", () => {
    const dia = { ...valido, rendas: [{ ...valido.rendas[0], dia: "32" }] };
    const zero = { ...valido, rendas: [{ ...valido.rendas[0], valor: "0,00" }] };
    expect(boasVindasSchema.safeParse(dia).success).toBe(false);
    expect(boasVindasSchema.safeParse(zero).success).toBe(false);
  });
});

describe("moeda", () => {
  it("formata em reais por padrão e na moeda escolhida", () => {
    expect(formatarMoeda(1234.5)).toBe("R$\u00a01.234,50");
    expect(formatarMoeda(1234.5, "EUR")).toBe("€\u00a01.234,50");
    expect(formatarMoeda(1234.5, "USD")).toBe("US$\u00a01.234,50");
  });

  it("código inválido cai no real em vez de quebrar a tela", () => {
    expect(formatarMoeda(10, "???")).toBe(formatarMoeda(10, "BRL"));
  });

  it("valida só códigos ISO conhecidos", () => {
    expect(moedaValida("ARS")).toBe(true);
    expect(moedaValida("ars")).toBe(false);
    expect(moedaValida("ABC")).toBe(false);
  });

  it("acha a moeda pelo nome (com ou sem acento), código ou símbolo", () => {
    expect(buscarMoedas("peso argentino")[0].codigo).toBe("ARS");
    expect(buscarMoedas("gbp")[0].codigo).toBe("GBP");
    expect(buscarMoedas("libra")[0].nome.toLowerCase()).toContain("libra");
    expect(buscarMoedas("iene")[0].codigo).toBe("JPY");
    expect(buscarMoedas("")).toEqual([]);
  });

  it("nome e símbolo em português", () => {
    expect(nomeDaMoeda("ARS")).toBe("Peso argentino");
    expect(simboloDaMoeda("BRL")).toBe("R$");
  });
});

describe("notificação na moeda da pessoa", () => {
  it("mostra o valor na moeda do perfil", () => {
    const m = montarMensagem([{ descricao: "Aluguel", valor: 1200, estimado: false, vencimento: "2026-12-20", tipo: "no_dia" }], true, "EUR");
    expect(m.corpo).toBe("€\u00a01.200,00");
  });
});

describe("cadastro", () => {
  const dados = { email: "a@b.com", senha: "Senha!Forte123", confirmacao: "Senha!Forte123" };

  it("exige marcar o aceite dos Termos e da Política", () => {
    expect(cadastroSchema.safeParse(dados).success).toBe(false);
    expect(cadastroSchema.safeParse({ ...dados, aceite: "on" }).success).toBe(true);
  });
});

describe("o que já está cadastrado não se repete", () => {
  it("acha repetidas ignorando acento, caixa e espaços", () => {
    expect(descricoesRepetidas(["Água e esgoto", "Internet"], ["agua  E ESGOTO"])).toEqual(["Água e esgoto"]);
  });

  it("acha repetidas dentro da própria lista nova", () => {
    expect(descricoesRepetidas(["Aluguel", "aluguel "], [])).toEqual(["aluguel "]);
  });

  it("nomes diferentes passam", () => {
    expect(descricoesRepetidas(["Aluguel do apto", "Luz"], ["Aluguel"])).toEqual([]);
  });

  it("normaliza a descrição", () => {
    expect(normalizarDescricao("  Pró-labore   Mensal ")).toBe("pro-labore mensal");
  });
});
