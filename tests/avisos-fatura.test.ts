import { describe, expect, it } from "vitest";
import { juntarAvisosPorFatura, juntarEventosPorFatura } from "@/modules/notificacoes";

const NUBANK = { id: "aaaaaaaa-0000-4000-8000-000000000001", nome: "Nubank" };
const ITAU = { id: "aaaaaaaa-0000-4000-8000-000000000002", nome: "Itaú" };

describe("juntarAvisosPorFatura", () => {
  it("junta os gastos do mesmo cartão, vencimento e tipo num aviso com o total", () => {
    const avisos = juntarAvisosPorFatura([
      { descricao: "Aluguel", valor: 1500, estimado: false, vencimento: "2026-12-10", tipo: "no_dia" },
      { descricao: "Mercado", valor: 300.1, estimado: false, vencimento: "2026-12-10", tipo: "no_dia", cartao: NUBANK },
      { descricao: "Uber", valor: 45.2, estimado: true, vencimento: "2026-12-10", tipo: "no_dia", cartao: NUBANK },
      { descricao: "Farmácia", valor: 80, estimado: false, vencimento: "2026-12-10", tipo: "no_dia", cartao: ITAU },
      { descricao: "Gasolina", valor: 200, estimado: false, vencimento: "2026-12-07", tipo: "atrasada", cartao: NUBANK },
    ]);
    expect(avisos).toEqual([
      { descricao: "Aluguel", valor: 1500, estimado: false, vencimento: "2026-12-10", tipo: "no_dia" },
      { descricao: "Fatura Nubank", valor: 345.3, estimado: true, vencimento: "2026-12-10", tipo: "no_dia" },
      { descricao: "Fatura Itaú", valor: 80, estimado: false, vencimento: "2026-12-10", tipo: "no_dia" },
      { descricao: "Fatura Nubank", valor: 200, estimado: false, vencimento: "2026-12-07", tipo: "atrasada" },
    ]);
  });

  it("sem cartão, nada muda", () => {
    const soltos = [{ descricao: "Luz", valor: 90, estimado: true, vencimento: "2026-12-05", tipo: "um_dia" as const, cartao: null }];
    expect(juntarAvisosPorFatura(soltos)).toEqual([{ descricao: "Luz", valor: 90, estimado: true, vencimento: "2026-12-05", tipo: "um_dia" }]);
  });
});

describe("juntarEventosPorFatura", () => {
  const evento = (id: string, valor: number, paga: boolean, cartao?: typeof NUBANK, vencimento = "2026-12-10") => ({
    id,
    descricao: id,
    valor,
    estimado: false,
    paga,
    vencimento,
    cartao,
  });

  it("um evento por fatura, com id estável; com algo em aberto, mostra só o que falta pagar", () => {
    const eventos = juntarEventosPorFatura([
      evento("Aluguel", 1500, false, undefined, "2026-12-05"),
      evento("Mercado", 300, true, NUBANK),
      evento("Uber", 45.5, false, NUBANK),
    ]);
    expect(eventos).toEqual([
      { id: "Aluguel", descricao: "Aluguel", valor: 1500, estimado: false, paga: false, vencimento: "2026-12-05" },
      {
        id: `fatura-${NUBANK.id}:2026-12-10`,
        descricao: "Fatura Nubank",
        // Mercado (300) já pago; só o Uber (45,50) falta.
        valor: 45.5,
        estimado: false,
        paga: false,
        vencimento: "2026-12-10",
      },
    ]);
  });

  it("fatura toda paga aparece como paga; o crédito (negativo) entra no total", () => {
    const [f] = juntarEventosPorFatura([evento("Mercado", 300, true, NUBANK), evento("Crédito", -20, true, NUBANK)]);
    expect(f).toMatchObject({ paga: true, valor: 280 });
  });
});
