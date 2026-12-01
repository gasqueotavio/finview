import { beforeAll, describe, expect, it } from "vitest";
import { USUARIO_1, USUARIO_2, criarBanco } from "./banco";

let banco: Awaited<ReturnType<typeof criarBanco>>;
const TEXTO = "v1.iv.tag.dados";
const VENC = "2030-01-10";
const CREDITO = "v1.iv.tag.credito";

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
    como<{ ajuste: string }>(userId, "select public.pagar_fatura($1, $2, '2030-01-09', $3, $4, $5)::text as ajuste", [
      cartao,
      vencimento,
      valor,
      TEXTO,
      CREDITO,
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

  it("valor menor que a soma (estorno) vira crédito negativo na fatura", async () => {
    const cartao = await criarCartao(USUARIO_1);
    await gastoNoCartao(USUARIO_1, cartao, 100);
    await gastoNoCartao(USUARIO_1, cartao, 40);
    expect(await pagar(USUARIO_1, cartao, 110)).toBe("-30.00");
    const credito = (await itens(USUARIO_1, cartao)).find((i) => i.ajuste_fatura);
    expect(credito).toMatchObject({ valor: "-30.00", valor_pago: "-30.00", status: "pago" });
    const [{ descricao_enc }] = await como<{ descricao_enc: string }>(
      USUARIO_1,
      "select descricao_enc from public.lancamentos where cartao_id = $1 and ajuste_fatura",
      [cartao],
    );
    expect(descricao_enc).toBe(CREDITO);
    // O total que saiu da conta fecha com o valor pago.
    const [{ total }] = await como<{ total: string }>(
      USUARIO_1,
      "select sum(valor_pago)::text as total from public.lancamentos where cartao_id = $1",
      [cartao],
    );
    expect(total).toBe("110.00");
  });

  it("recusa valor pago zero e fatura sem nada a pagar", async () => {
    const cartao = await criarCartao(USUARIO_1);
    await gastoNoCartao(USUARIO_1, cartao, 100);
    await expect(pagar(USUARIO_1, cartao, 0)).rejects.toThrow(/maior que zero/);
    await pagar(USUARIO_1, cartao, null);
    await expect(pagar(USUARIO_1, cartao, null)).rejects.toThrow(/Nada a pagar/);
  });

  it("só o ajuste pode ter valor negativo", async () => {
    await expect(
      como(USUARIO_1, "insert into public.lancamentos (descricao_enc, valor, data_vencimento) values ($1, -5, $2)", [TEXTO, VENC]),
    ).rejects.toThrow(/lancamentos_valor_check/);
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

describe("definir_cartao_compromisso", () => {
  async function assinatura(inicio: string) {
    const [{ id }] = await como<{ id: string }>(
      USUARIO_1,
      `insert into public.compromissos (tipo, descricao_enc, valor_parcela, data_vencimento_inicial)
       values ('assinatura', $1, 50, $2) returning id`,
      [TEXTO, inicio],
    );
    await como(USUARIO_1, "select public.gerar_lancamentos($1, '2030-04-30')", [id]);
    return id;
  }
  const parcelas = (id: string) =>
    como<{ numero_parcela: number; data_vencimento: string; cartao_id: string | null; status: string }>(
      USUARIO_1,
      "select numero_parcela, data_vencimento::text, cartao_id, status::text from public.lancamentos where compromisso_id = $1 order by numero_parcela",
      [id],
    );

  it("põe no cartão: pendentes futuras vão para as faturas; pagas ficam", async () => {
    const cartao = await criarCartao(USUARIO_1);
    const id = await assinatura("2030-01-20");
    await como(USUARIO_1, "select public.pagar_lancamento((select id from public.lancamentos where compromisso_id = $1 and numero_parcela = 1), 50, '2030-01-20')", [id]);

    // Cobrança no dia 20; o cartão fecha dia 3 e vence dia 10: cai na fatura de 10/02.
    const [{ n }] = await como<{ n: number }>(USUARIO_1, "select public.definir_cartao_compromisso($1, $2, '2030-02-10') as n", [id, cartao]);
    expect(n).toBe(3);
    expect((await parcelas(id)).map((p) => [p.numero_parcela, p.data_vencimento, p.cartao_id === cartao, p.status])).toEqual([
      [1, "2030-01-20", false, "pago"],
      [2, "2030-03-10", true, "pendente"],
      [3, "2030-04-10", true, "pendente"],
      [4, "2030-05-10", true, "pendente"],
    ]);
    // As próximas parcelas geradas já nascem no cartão e na fatura certa.
    await como(USUARIO_1, "select public.gerar_lancamentos($1, '2030-06-30')", [id]);
    expect((await parcelas(id)).at(-1)).toMatchObject({ numero_parcela: 5, data_vencimento: "2030-06-10" });
    expect((await parcelas(id)).at(-1)?.cartao_id).toBe(cartao);
  });

  it("tirar do cartão mantém as datas", async () => {
    const cartao = await criarCartao(USUARIO_1);
    const id = await assinatura("2030-01-20");
    await como(USUARIO_1, "select public.definir_cartao_compromisso($1, $2, '2030-02-10')", [id, cartao]);
    await como(USUARIO_1, "select public.definir_cartao_compromisso($1, null)", [id]);
    const lista = await parcelas(id);
    expect(lista.every((p) => p.cartao_id === null)).toBe(true);
    expect(lista[0].data_vencimento).toBe("2030-02-10");
  });

  it("recusa cartão de outra pessoa e cartão sem o primeiro vencimento", async () => {
    // USUARIO_2 já foi excluído no teste de exclusão de conta: outra pessoa nova.
    const outra = "33333333-3333-3333-3333-333333333333";
    await banco.db.query("insert into auth.users values ($1) on conflict do nothing", [outra]);
    const alheio = await criarCartao(outra);
    const id = await assinatura("2030-01-20");
    await expect(como(USUARIO_1, "select public.definir_cartao_compromisso($1, $2, '2030-02-10')", [id, alheio])).rejects.toThrow(
      /compromissos_cartao_fkey/,
    );
    const meu = await criarCartao(USUARIO_1);
    await expect(como(USUARIO_1, "select public.definir_cartao_compromisso($1, $2)", [id, meu])).rejects.toThrow(/primeiro vencimento/);
  });
});

describe("lembretes e agenda sabem o cartão", () => {
  it("notificacoes_do_dia e feed_agenda devolvem o cartão de cada conta", async () => {
    const cartao = await criarCartao(USUARIO_1);
    // Perto de hoje: a agenda só mostra de 90 dias atrás a 400 dias à frente.
    const [{ dia }] = await como<{ dia: string }>(USUARIO_1, "select (current_date + 10)::text as dia");
    await gastoNoCartao(USUARIO_1, cartao, 25, dia);
    await banco.db.query("insert into public.notificacao_preferencias (user_id) values ($1) on conflict do nothing", [USUARIO_1]);
    await banco.db.query(
      "insert into public.push_inscricoes (user_id, endpoint, p256dh, auth) values ($1, 'https://push.exemplo/1', 'p', 'a') on conflict do nothing",
      [USUARIO_1],
    );
    const avisos = await banco.como<{ cartao_id: string | null; cartao_nome_enc: string | null }>(
      "service_role",
      null,
      "select cartao_id, cartao_nome_enc from public.notificacoes_do_dia($1::date) where cartao_id = $2",
      [dia, cartao],
    );
    expect(avisos).toEqual([{ cartao_id: cartao, cartao_nome_enc: TEXTO }]);

    // O link de agenda é público (anon) e só vê as contas do dono do token.
    const hash = "a".repeat(64);
    await banco.db.query("insert into public.agenda_links (user_id, token_hash) values ($1, $2) on conflict do nothing", [USUARIO_1, hash]);
    const eventos = await banco.como<{ cartao_id: string | null; cartao_nome_enc: string | null }>(
      "anon",
      null,
      "select cartao_id, cartao_nome_enc from public.feed_agenda($1) where cartao_id = $2",
      [hash, cartao],
    );
    expect(eventos).toEqual([{ cartao_id: cartao, cartao_nome_enc: TEXTO }]);
  });
});
