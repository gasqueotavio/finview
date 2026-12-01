import { beforeAll, describe, expect, it } from "vitest";
import { USUARIO_1, criarBanco } from "./banco";

// Correções do QA de 01/12/2026 no cartão de crédito. Cada teste reproduz um defeito achado.
let banco: Awaited<ReturnType<typeof criarBanco>>;
const TEXTO = "v1.iv.tag.dados";

const como = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  banco.como<T>("authenticated", USUARIO_1, sql, params);

async function criarCartao(fechamento: number, vencimento: number) {
  const [{ id }] = await como<{ id: string }>(
    "insert into public.cartoes (nome_enc, dia_fechamento, dia_vencimento) values ($1, $2, $3) returning id",
    [TEXTO, fechamento, vencimento],
  );
  return id;
}

async function compromissoNoCartao(cartao: string, inicio: string, opcoes: { tipo?: string; total?: number | null; valor?: number } = {}) {
  const [{ id }] = await como<{ id: string }>(
    `insert into public.compromissos (tipo, descricao_enc, valor_parcela, total_parcelas, data_vencimento_inicial, cartao_id)
     values ($1, $2, $3, $4, $5, $6) returning id`,
    [opcoes.tipo ?? "assinatura", TEXTO, opcoes.valor ?? 50, opcoes.total ?? null, inicio, cartao],
  );
  return id;
}

const gerar = (id: string, horizonte: string) => como("select public.gerar_lancamentos($1, $2)", [id, horizonte]);

const parcelas = (id: string) =>
  como<{ numero_parcela: number | null; tipo: string; data_vencimento: string; status: string; valor: string; cartao_id: string | null }>(
    `select numero_parcela, tipo::text, data_vencimento::text, status::text, valor::text, cartao_id
       from public.lancamentos where compromisso_id = $1 order by data_vencimento, numero_parcela nulls last`,
    [id],
  );

beforeAll(async () => {
  banco = await criarBanco();
}, 60_000);

describe("parcelas no cartão seguem o dia de vencimento do cartão", () => {
  it("vence dia 31: depois de abril (30), maio volta para 31", async () => {
    const cartao = await criarCartao(24, 31);
    const id = await compromissoNoCartao(cartao, "2030-04-30");
    await gerar(id, "2030-07-31");
    expect((await parcelas(id)).map((p) => p.data_vencimento)).toEqual(["2030-04-30", "2030-05-31", "2030-06-30", "2030-07-31"]);
  });

  it("vence dia 30: fevereiro cai no dia 28 e março volta para 30", async () => {
    const cartao = await criarCartao(20, 30);
    const id = await compromissoNoCartao(cartao, "2031-01-30");
    await gerar(id, "2031-03-31");
    expect((await parcelas(id)).map((p) => p.data_vencimento)).toEqual(["2031-01-30", "2031-02-28", "2031-03-30"]);
  });
});

describe("desfazer pagamento de um item só da fatura", () => {
  it("é recusado: a fatura se desfaz inteira (desfazer_fatura)", async () => {
    const cartao = await criarCartao(3, 10);
    const [{ id }] = await como<{ id: string }>(
      `insert into public.lancamentos (descricao_enc, valor, data_vencimento, cartao_id, status, data_pagamento, valor_pago)
       values ($1, 100, '2030-01-10', $2, 'pago', '2030-01-09', 100) returning id`,
      [TEXTO, cartao],
    );
    await expect(como("select public.desfazer_pagamento($1)", [id])).rejects.toThrow(/cartão|fatura/i);
  });
});

describe("corte pela fatura ainda aberta", () => {
  // Cartão fecha 25 e vence 5. "Hoje" = 01/12/2030: a fatura de 05/12 já fechou (25/11); a aberta vence em 05/01/2031.
  const CORTE = "2031-01-05";

  async function parcelamento() {
    const cartao = await criarCartao(25, 5);
    const id = await compromissoNoCartao(cartao, "2030-12-05", { tipo: "parcelamento", total: 3, valor: 100 });
    await gerar(id, "2031-03-31");
    return { cartao, id };
  }

  it("editar o valor não mexe na parcela da fatura fechada", async () => {
    const { id } = await parcelamento();
    await como("select public.editar_compromisso($1, $2, 130, false, null, null, $3)", [id, TEXTO, CORTE]);
    expect((await parcelas(id)).map((p) => [p.data_vencimento, p.valor])).toEqual([
      ["2030-12-05", "100.00"],
      ["2031-01-05", "130.00"],
      ["2031-02-05", "130.00"],
    ]);
  });

  it("tirar do cartão deixa a parcela da fatura fechada no cartão e volta as outras para a data da cobrança", async () => {
    const { cartao, id } = await parcelamento();
    // Cobrança original no dia 28 (a do cartão 25/5 caiu na fatura de 05/12).
    await como("select public.definir_cartao_compromisso($1, null, '2030-11-28', $2)", [id, CORTE]);
    expect((await parcelas(id)).map((p) => [p.data_vencimento, p.cartao_id === cartao])).toEqual([
      ["2030-12-05", true],
      ["2030-12-28", false],
      ["2031-01-28", false],
    ]);
  });

  it("quitar no cartão: a quitação entra na fatura aberta e a parcela da fatura fechada continua", async () => {
    const { cartao, id } = await parcelamento();
    await como("select public.quitar_compromisso($1, '2030-12-01', 180, $2, $3)", [id, TEXTO, CORTE]);
    expect((await parcelas(id)).map((p) => [p.tipo, p.data_vencimento, p.status, p.cartao_id === cartao])).toEqual([
      ["parcela", "2030-12-05", "pendente", true],
      ["parcela", "2031-01-05", "cancelado", true],
      ["quitacao", "2031-01-05", "pendente", true],
      ["parcela", "2031-02-05", "cancelado", true],
    ]);
    // Paga com a fatura e, se o pagamento da fatura for desfeito, volta a pendente junto.
    await como("select public.pagar_fatura($1, $2, '2031-01-04')", [cartao, CORTE]);
    await como("select public.desfazer_fatura($1, $2)", [cartao, CORTE]);
    expect((await parcelas(id)).find((p) => p.tipo === "quitacao")?.status).toBe("pendente");
  });

  it("quitar fora do cartão continua como antes (paga na hora)", async () => {
    const [{ id }] = await como<{ id: string }>(
      `insert into public.compromissos (tipo, descricao_enc, valor_parcela, total_parcelas, data_vencimento_inicial)
       values ('parcelamento', $1, 100, 2, '2030-12-10') returning id`,
      [TEXTO],
    );
    await gerar(id, "2031-03-31");
    await como("select public.quitar_compromisso($1, '2030-12-01', 190, $2)", [id, TEXTO]);
    expect((await parcelas(id)).find((p) => p.tipo === "quitacao")).toMatchObject({ status: "pago", data_vencimento: "2030-12-01", cartao_id: null });
  });
});
