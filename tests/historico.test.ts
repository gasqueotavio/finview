import { describe, expect, it } from "vitest";
import type { Lancamento } from "@/modules/lancamentos";
import {
  agruparPorMes,
  combinaComTexto,
  lerFiltros,
  periodoPadrao,
  totaisPorCategoria,
  ultimoDiaDoMes,
} from "@/modules/lancamentos/historico";

const HOJE = "2026-11-30";
const CATEGORIA = "3f0c1e9a-1b2c-4d5e-8f90-123456789abc";

function lancamento(parcial: Partial<Lancamento>): Lancamento {
  return {
    id: crypto.randomUUID(),
    tipo: "avulso",
    compromissoId: null,
    categoriaId: null,
    descricao: "Conta",
    observacao: null,
    valor: 100,
    valorEstimado: false,
    valorPago: null,
    dataVencimento: "2026-11-10",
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

describe("período", () => {
  it("padrão: últimos 12 meses até o fim do mês atual", () => {
    expect(periodoPadrao(HOJE)).toEqual({ de: "2025-12-01", ate: "2026-11-30" });
    expect(periodoPadrao("2026-03-05")).toEqual({ de: "2025-04-01", ate: "2026-03-31" });
  });

  it("último dia do mês, inclusive fevereiro de ano bissexto", () => {
    expect(ultimoDiaDoMes("2028-02-10")).toBe("2028-02-29");
    expect(ultimoDiaDoMes("2026-02-01")).toBe("2026-02-28");
    expect(ultimoDiaDoMes("2026-12-31")).toBe("2026-12-31");
  });
});

describe("lerFiltros", () => {
  it("sem parâmetros usa o padrão", () => {
    expect(lerFiltros({}, HOJE)).toEqual({ de: "2025-12-01", ate: "2026-11-30", categoria: null, situacao: null, texto: "" });
  });

  it("aceita filtros válidos", () => {
    const f = lerFiltros({ de: "2026-01-01", ate: "2026-03-31", categoria: CATEGORIA, situacao: "pago", q: "  mercado " }, HOJE);
    expect(f).toEqual({ de: "2026-01-01", ate: "2026-03-31", categoria: CATEGORIA, situacao: "pago", texto: "mercado" });
    expect(lerFiltros({ categoria: "sem" }, HOJE).categoria).toBe("sem");
  });

  it("descarta valores inválidos em vez de quebrar a consulta", () => {
    const f = lerFiltros({ de: "ontem", ate: "2026-13-40", categoria: "1 or 1=1", situacao: "cancelado" }, HOJE);
    expect(f).toMatchObject({ de: "2025-12-01", ate: "2026-11-30", categoria: null, situacao: null });
    expect(lerFiltros({ situacao: "constructor" }, HOJE).situacao).toBeNull();
  });

  it("inverte o período se vier ao contrário", () => {
    expect(lerFiltros({ de: "2026-05-01", ate: "2026-02-01" }, HOJE)).toMatchObject({ de: "2026-02-01", ate: "2026-05-01" });
  });

  it("usa o primeiro valor de parâmetros repetidos e limita o texto", () => {
    expect(lerFiltros({ q: ["luz", "agua"] }, HOJE).texto).toBe("luz");
    expect(lerFiltros({ q: "x".repeat(500) }, HOJE).texto).toHaveLength(100);
  });
});

describe("combinaComTexto", () => {
  const l = { descricao: "Conta de Água", observacao: "Sabesp, apartamento" };

  it("ignora acentos e maiúsculas e procura também na observação", () => {
    expect(combinaComTexto(l, "agua")).toBe(true);
    expect(combinaComTexto(l, "SABESP")).toBe(true);
  });

  it("exige todas as palavras, em qualquer ordem", () => {
    expect(combinaComTexto(l, "apartamento água")).toBe(true);
    expect(combinaComTexto(l, "água luz")).toBe(false);
  });

  it("texto vazio combina com tudo; observação ausente não quebra", () => {
    expect(combinaComTexto(l, "   ")).toBe(true);
    expect(combinaComTexto({ descricao: "Aluguel", observacao: null }, "aluguel")).toBe(true);
  });
});

describe("totais e agrupamento", () => {
  const lista = [
    lancamento({ categoriaId: CATEGORIA, valor: 100, situacao: "pago", valorPago: 90.1, dataVencimento: "2026-11-20" }),
    lancamento({ categoriaId: CATEGORIA, valor: 50.2, dataVencimento: "2026-11-05" }),
    lancamento({ valor: 30, situacao: "atrasado", dataVencimento: "2026-10-15" }),
  ];

  it("soma por categoria usando o valor pago quando já foi paga", () => {
    const totais = totaisPorCategoria(lista);
    expect(totais.get(CATEGORIA)).toBe(140.3);
    expect(totais.get("sem")).toBe(30);
  });

  it("ajuste da fatura (juros, estorno) não entra em nenhuma categoria", () => {
    const totais = totaisPorCategoria([...lista, lancamento({ valor: -20, situacao: "pago", valorPago: -20, ajusteFatura: true })]);
    expect(totais.get("sem")).toBe(30);
  });

  it("agrupa por mês mantendo a ordem e somando cada mês", () => {
    const grupos = agruparPorMes(lista);
    expect(grupos.map((g) => [g.mes, g.itens.length, g.total])).toEqual([
      ["2026-11", 2, 140.3],
      ["2026-10", 1, 30],
    ]);
  });
});
