import { beforeAll, describe, expect, it } from "vitest";
import { USUARIO_1, USUARIO_2, criarBanco } from "./banco";

let banco: Awaited<ReturnType<typeof criarBanco>>;
const TEXTO = "v1.iv.tag.dados";
const VENC = "2030-01-10";

const como = <T = Record<string, unknown>>(userId: string, sql: string, params: unknown[] = []) =>
  banco.como<T>("authenticated", userId, sql, params);

async function criarCartao(userId: string) {
  const [{ id }] = await como<{ id: string }>(
    userId,
    "insert into public.cartoes (nome_enc, dia_fechamento, dia_vencimento) values ($1, 3, 10) returning id",
    [TEXTO],
  );
  return id;
}

async function gastoNoCartao(userId: string, cartaoId: string, valor: number, vencimento = VENC) {
  const [{ id }] = await como<{ id: string }>(
    userId,
    `insert into public.lancamentos (descricao_enc, valor, data_vencimento, cartao_id, data_compra)
     values ($1, $2, $3, $4, '2029-12-20') returning id`,
    [TEXTO, valor, vencimento, cartaoId],
  );
  return id;
}

const itens = (userId: string, cartaoId: string, vencimento = VENC) =>
  como<{ valor: string; status: string; valor_pago: string | null; ajuste_fatura: boolean }>(
    userId,
    `select valor::text, status::text, valor_pago::text, ajuste_fatura from public.lancamentos
      where cartao_id = $1 and data_vencimento = $2 order by ajuste_fatura, public.lancamentos.valor`,
    [cartaoId, vencimento],
  );

beforeAll(async () => {
  banco = await criarBanco();
}, 60_000);

describe("cartões", () => {
  it("cada um vê só os próprios cartões e não lança no cartão de outra pessoa", async () => {
    const cartao = await criarCartao(USUARIO_1);
    expect(await como(USUARIO_2, "select id from public.cartoes where id = $1", [cartao])).toHaveLength(0);
    await expect(gastoNoCartao(USUARIO_2, cartao, 10)).rejects.toThrow();
  });

  it("data da compra só existe em gasto no cartão", async () => {
    await expect(
      como(USUARIO_1, "insert into public.lancamentos (descricao_enc, valor, data_vencimento, data_compra) values ($1, 10, $2, $2)", [TEXTO, VENC]),
    ).rejects.toThrow(/lancamentos_compra_no_cartao/);
  });

  it("cartão com lançamentos não pode ser excluído", async () => {
    const cartao = await criarCartao(USUARIO_1);
    await gastoNoCartao(USUARIO_1, cartao, 10);
    await expect(como(USUARIO_1, "delete from public.cartoes where id = $1", [cartao])).rejects.toThrow(/lancamentos_cartao_fkey/);
  });

  it("parcelas de um compromisso no cartão herdam o cartão", async () => {
    const cartao = await criarCartao(USUARIO_1);
    const [{ id }] = await como<{ id: string }>(
      USUARIO_1,
      `insert into public.compromissos (tipo, descricao_enc, valor_parcela, total_parcelas, data_vencimento_inicial, cartao_id)
       values ('parcelamento', $1, 100, 3, $2, $3) returning id`,
      [TEXTO, VENC, cartao],
    );
    await como(USUARIO_1, "select public.gerar_lancamentos($1)", [id]);
    const parcelas = await como<{ cartao_id: string; data_vencimento: string }>(
      USUARIO_1,
      "select cartao_id, data_vencimento::text from public.lancamentos where compromisso_id = $1 order by numero_parcela",
      [id],
    );
    expect(parcelas.map((p) => p.cartao_id)).toEqual([cartao, cartao, cartao]);
    expect(parcelas.map((p) => p.data_vencimento)).toEqual(["2030-01-10", "2030-02-10", "2030-03-10"]);
  });
});

describe("pagar_fatura", () => {
  const pagar = (userId: string, cartao: string, valor: number | null, vencimento = VENC) =>
    como<{ ajuste: string }>(userId, "select public.pagar_fatura($1, $2, '2030-01-09', $3, $4)::text as ajuste", [
      cartao,
      vencimento,
      valor,
      TEXTO,
    ]).then((r) => r[0].ajuste);

  it("paga todos os itens pendentes pela soma, sem ajuste", async () => {
    const cartao = await criarCartao(USUARIO_1);
    await gastoNoCartao(USUARIO_1, cartao, 100);
    await gastoNoCartao(USUARIO_1, cartao, 50.5);
    await gastoNoCartao(USUARIO_1, cartao, 30, "2030-02-10"); // outra fatura

    expect(await pagar(USUARIO_1, cartao, null)).toBe("0");
    expect((await itens(USUARIO_1, cartao)).map((i) => [i.status, i.valor_pago])).toEqual([
      ["pago", "50.50"],
      ["pago", "100.00"],
    ]);
    expect((await itens(USUARIO_1, cartao, "2030-02-10"))[0].status).toBe("pendente");
  });

  it("valor maior que a soma cria o ajuste já pago", async () => {
    const cartao = await criarCartao(USUARIO_1);
    await gastoNoCartao(USUARIO_1, cartao, 100);
    expect(await pagar(USUARIO_1, cartao, 112.9)).toBe("12.90");
    const lista = await itens(USUARIO_1, cartao);
    expect(lista.at(-1)).toMatchObject({ ajuste_fatura: true, status: "pago", valor: "12.90", valor_pago: "12.90" });
  });

  it("recusa valor menor que a soma e fatura sem nada a pagar", async () => {
    const cartao = await criarCartao(USUARIO_1);
    await gastoNoCartao(USUARIO_1, cartao, 100);
    await expect(pagar(USUARIO_1, cartao, 90)).rejects.toThrow(/menor que a soma/);
    await pagar(USUARIO_1, cartao, null);
    await expect(pagar(USUARIO_1, cartao, null)).rejects.toThrow(/Nada a pagar/);
  });

  it("não paga a fatura de outra pessoa", async () => {
    const cartao = await criarCartao(USUARIO_1);
    await gastoNoCartao(USUARIO_1, cartao, 100);
    await expect(pagar(USUARIO_2, cartao, null)).rejects.toThrow(/Cartão não encontrado/);
  });

  it("desfazer volta os itens a pendente e apaga o ajuste", async () => {
    const cartao = await criarCartao(USUARIO_1);
    await gastoNoCartao(USUARIO_1, cartao, 100);
    await pagar(USUARIO_1, cartao, 120);
    await como(USUARIO_1, "select public.desfazer_fatura($1, $2)", [cartao, VENC]);
    expect(await itens(USUARIO_1, cartao)).toEqual([{ valor: "100.00", status: "pendente", valor_pago: null, ajuste_fatura: false }]);
  });

  it("um gasto do cartão não é pago sozinho, só com a fatura", async () => {
    const cartao = await criarCartao(USUARIO_1);
    const gasto = await gastoNoCartao(USUARIO_1, cartao, 100);
    await expect(como(USUARIO_1, "select public.pagar_lancamento($1, 100, '2030-01-05')", [gasto])).rejects.toThrow(
      /pague a fatura/,
    );
  });

  it("excluir a conta leva cartões e lançamentos juntos", async () => {
    const cartao = await criarCartao(USUARIO_2);
    await gastoNoCartao(USUARIO_2, cartao, 10);
    // O mesmo caminho do botão "Excluir conta".
    await como(USUARIO_2, "select public.excluir_minha_conta()");
    const restantes = await banco.db.query("select id from public.cartoes where user_id = $1", [USUARIO_2]);
    expect(restantes.rows).toHaveLength(0);
  });
});
