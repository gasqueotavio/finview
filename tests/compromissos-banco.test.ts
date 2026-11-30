import { beforeAll, describe, expect, it } from "vitest";
import { USUARIO_1, USUARIO_2, criarBanco } from "./banco";

// Regras de dinheiro dos compromissos, com as migrations de verdade no PGlite.
// Datas em 2030+ para não dependerem do dia em que o teste roda (nada fica "atrasado").

let banco: Awaited<ReturnType<typeof criarBanco>>;
const TEXTO = "v1.iv.tag.dados";
const OUTRO_TEXTO = "v1.iv.tag.outro";

const como = <T = Record<string, unknown>>(sql: string, params: unknown[] = [], userId = USUARIO_1) =>
  banco.como<T>("authenticated", userId, sql, params);

type Compromisso = {
  tipo?: string;
  valor?: number;
  total?: number | null;
  primeira?: number;
  frequencia?: string;
  inicio: string;
  variavel?: boolean;
  valorAnual?: number;
  parcelasPorAno?: number;
  taxa?: number | null;
  saldo?: number;
  saldoEm?: string;
};

async function criar(c: Compromisso, userId = USUARIO_1) {
  const [{ id }] = await como<{ id: string }>(
    `insert into public.compromissos (
       tipo, descricao_enc, valor_parcela, total_parcelas, primeira_parcela, frequencia,
       data_vencimento_inicial, valor_variavel, valor_anual, parcelas_por_ano,
       taxa_juros_mensal, saldo_informado, saldo_informado_em
     ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) returning id`,
    [
      c.tipo ?? "parcelamento",
      TEXTO,
      c.valor ?? 100,
      c.total === undefined ? 3 : c.total,
      c.primeira ?? 1,
      c.frequencia ?? "mensal",
      c.inicio,
      c.variavel ?? false,
      c.valorAnual ?? null,
      c.parcelasPorAno ?? null,
      c.taxa ?? null,
      c.saldo ?? null,
      c.saldoEm ?? null,
    ],
    userId,
  );
  return id;
}

const gerar = async (id: string, horizonte: string | null = null) =>
  (await como<{ n: number }>("select public.gerar_lancamentos($1, $2) as n", [id, horizonte]))[0].n;

type Parcela = {
  numero_parcela: number;
  ano_referencia: number | null;
  data_vencimento: string;
  valor: string;
  valor_estimado: boolean;
  status: string;
  tipo: string;
  descricao_enc: string;
};

const parcelas = (id: string) =>
  como<Parcela>(
    `select numero_parcela, ano_referencia, data_vencimento::text, valor::text, valor_estimado,
            status::text, tipo::text, descricao_enc
       from public.lancamentos where compromisso_id = $1
      order by data_vencimento, numero_parcela`,
    [id],
  );

const pagar = (id: string, numero: number, valor: number, data: string) =>
  como(
    `select public.pagar_lancamento(
       (select id from public.lancamentos where compromisso_id = $1 and numero_parcela = $2 and ano_referencia is null), $3, $4)`,
    [id, numero, valor, data],
  );

const saldo = async (id: string) =>
  (await como<{ s: string | null }>("select public.saldo_devedor_atual($1)::text as s", [id]))[0].s;

beforeAll(async () => {
  banco = await criarBanco();
}, 60_000);

describe("gerar_lancamentos", () => {
  it("parcelamento: uma parcela por mês, numeradas, com o valor da parcela", async () => {
    const id = await criar({ inicio: "2030-01-15", total: 3, valor: 250 });
    expect(await gerar(id)).toBe(3);
    expect((await parcelas(id)).map((p) => [p.numero_parcela, p.data_vencimento, p.valor, p.status])).toEqual([
      [1, "2030-01-15", "250.00", "pendente"],
      [2, "2030-02-15", "250.00", "pendente"],
      [3, "2030-03-15", "250.00", "pendente"],
    ]);
  });

  it("é idempotente: chamar de novo não duplica", async () => {
    const id = await criar({ inicio: "2030-01-15" });
    await gerar(id);
    expect(await gerar(id)).toBe(0);
    expect(await parcelas(id)).toHaveLength(3);
  });

  it("financiamento em andamento começa na parcela informada (25 de 27)", async () => {
    const id = await criar({ tipo: "financiamento", inicio: "2030-05-10", total: 27, primeira: 25 });
    await gerar(id);
    expect((await parcelas(id)).map((p) => [p.numero_parcela, p.data_vencimento])).toEqual([
      [25, "2030-05-10"],
      [26, "2030-06-10"],
      [27, "2030-07-10"],
    ]);
  });

  it("dia 31 vira o último dia dos meses curtos, sem acumular desvio", async () => {
    const id = await criar({ inicio: "2031-01-31", total: 4 });
    await gerar(id);
    expect((await parcelas(id)).map((p) => p.data_vencimento)).toEqual(["2031-01-31", "2031-02-28", "2031-03-31", "2031-04-30"]);
  });

  it("frequência trimestral pula de 3 em 3 meses", async () => {
    const id = await criar({ inicio: "2030-01-05", total: 3, frequencia: "trimestral" });
    await gerar(id);
    expect((await parcelas(id)).map((p) => p.data_vencimento)).toEqual(["2030-01-05", "2030-04-05", "2030-07-05"]);
  });

  it("sem prazo (assinatura) gera até o horizonte; valor variável nasce como estimativa", async () => {
    const id = await criar({ tipo: "assinatura", inicio: "2030-01-20", total: null, variavel: true });
    expect(await gerar(id, "2030-04-30")).toBe(4);
    const lista = await parcelas(id);
    expect(lista.map((p) => p.data_vencimento)).toEqual(["2030-01-20", "2030-02-20", "2030-03-20", "2030-04-20"]);
    expect(lista.every((p) => p.valor_estimado)).toBe(true);
    // Horizonte maior: só acrescenta o que falta.
    expect(await gerar(id, "2030-06-30")).toBe(2);
  });

  it("só assinatura, conta fixa e conta anual podem ficar sem prazo", async () => {
    await expect(criar({ tipo: "parcelamento", inicio: "2030-01-01", total: null })).rejects.toThrow(/compromissos_prazo_check/);
  });

  it("não gera nada para compromisso encerrado", async () => {
    const id = await criar({ tipo: "assinatura", inicio: "2030-01-20", total: null });
    await como("select public.cancelar_compromisso($1, '2029-12-01')", [id]);
    expect(await gerar(id, "2030-06-30")).toBe(0);
  });
});

describe("pagamento", () => {
  it("pagar valor estimado confirma o valor real", async () => {
    const id = await criar({ tipo: "fixo", inicio: "2030-01-10", total: null, variavel: true, valor: 200 });
    await gerar(id, "2030-01-31");
    await pagar(id, 1, 187.45, "2030-01-09");
    expect((await parcelas(id))[0]).toMatchObject({ status: "pago", valor: "187.45", valor_estimado: false });
  });

  it("não paga duas vezes nem com valor zero", async () => {
    const id = await criar({ inicio: "2030-01-10" });
    await gerar(id);
    await expect(pagar(id, 1, 0, "2030-01-10")).rejects.toThrow(/maior que zero/);
    await pagar(id, 1, 100, "2030-01-10");
    await expect(pagar(id, 1, 100, "2030-01-10")).rejects.toThrow(/não está pendente/);
  });
});

describe("quitação antecipada", () => {
  it("cancela as pendentes, registra a quitação paga e encerra o compromisso", async () => {
    const id = await criar({ inicio: "2030-01-10", total: 4, valor: 500 });
    await gerar(id);
    await pagar(id, 1, 500, "2030-01-10");
    await como("select public.quitar_compromisso($1, '2030-02-01', 1350, $2)", [id, TEXTO]);

    const lista = await parcelas(id);
    expect(lista.map((p) => [p.tipo, p.numero_parcela, p.status])).toEqual([
      ["parcela", 1, "pago"],
      ["quitacao", null, "pago"],
      ["parcela", 2, "cancelado"],
      ["parcela", 3, "cancelado"],
      ["parcela", 4, "cancelado"],
    ]);
    expect(lista.find((p) => p.tipo === "quitacao")?.valor).toBe("1350.00");
    const [c] = await como<{ status: string; encerrado_em: string }>(
      "select status::text, encerrado_em::text from public.compromissos where id = $1",
      [id],
    );
    expect(c).toEqual({ status: "quitado", encerrado_em: "2030-02-01" });
  });

  it("não quita duas vezes nem desfaz a quitação pelo desfazer pagamento", async () => {
    const id = await criar({ inicio: "2030-01-10" });
    await gerar(id);
    const [{ q }] = await como<{ q: string }>("select public.quitar_compromisso($1, '2030-01-05', 280, $2) as q", [id, TEXTO]);
    await expect(como("select public.quitar_compromisso($1, '2030-01-06', 1, $2)", [id, TEXTO])).rejects.toThrow(/não está ativo/);
    await expect(como("select public.desfazer_pagamento($1)", [q])).rejects.toThrow(/quitação/);
  });
});

describe("cancelamento", () => {
  it("cancela só as pendentes a partir da data; pagas e anteriores ficam", async () => {
    const id = await criar({ tipo: "assinatura", inicio: "2030-01-15", total: null });
    await gerar(id, "2030-04-30");
    await pagar(id, 1, 100, "2030-01-15");
    await como("select public.cancelar_compromisso($1, '2030-03-01')", [id]);
    expect((await parcelas(id)).map((p) => [p.data_vencimento, p.status])).toEqual([
      ["2030-01-15", "pago"],
      ["2030-02-15", "pendente"],
      ["2030-03-15", "cancelado"],
      ["2030-04-15", "cancelado"],
    ]);
  });

  it("não cancela de outra pessoa", async () => {
    const id = await criar({ inicio: "2030-01-15" });
    await expect(como("select public.cancelar_compromisso($1, '2030-01-01')", [id], USUARIO_2)).rejects.toThrow(/não encontrado/);
  });
});

describe("contas anuais", () => {
  const anual = (inicio = "2030-02-10", valorAnual = 1000, parcelasPorAno = 3) =>
    criar({ tipo: "anual", frequencia: "anual", total: null, inicio, valorAnual, parcelasPorAno, valor: valorAnual / parcelasPorAno });

  it("gera um ciclo por ano; os centavos vão para a 1ª parcela; anos seguintes são estimativa", async () => {
    const id = await anual();
    await gerar(id, "2031-12-31");
    const lista = await parcelas(id);
    expect(lista.map((p) => [p.ano_referencia, p.numero_parcela, p.data_vencimento, p.valor, p.valor_estimado])).toEqual([
      [2030, 1, "2030-02-10", "333.34", false],
      [2030, 2, "2030-03-10", "333.33", false],
      [2030, 3, "2030-04-10", "333.33", false],
      [2031, 1, "2031-02-10", "333.34", true],
      [2031, 2, "2031-03-10", "333.33", true],
      [2031, 3, "2031-04-10", "333.33", true],
    ]);
  });

  it("replanejar troca o plano do ano (cota única) e vira o padrão", async () => {
    const id = await anual();
    await gerar(id, "2030-12-31");
    await como("select public.replanejar_ano($1, 2030, 1, 950, '2030-02-05')", [id]);
    expect((await parcelas(id)).map((p) => [p.numero_parcela, p.data_vencimento, p.valor, p.valor_estimado])).toEqual([
      [1, "2030-02-05", "950.00", false],
    ]);
    const [c] = await como<{ valor_anual: string; parcelas_por_ano: number }>(
      "select valor_anual::text, parcelas_por_ano from public.compromissos where id = $1",
      [id],
    );
    expect(c).toEqual({ valor_anual: "950.00", parcelas_por_ano: 1 });
    // O ano já gerado não é refeito; o seguinte usa o plano novo.
    await gerar(id, "2031-12-31");
    expect((await parcelas(id)).filter((p) => p.ano_referencia === 2031).map((p) => p.valor)).toEqual(["950.00"]);
  });

  it("não replaneja ano com parcela paga nem com vencimento em outro ano", async () => {
    const id = await anual();
    await gerar(id, "2030-12-31");
    await como(
      "select public.pagar_lancamento((select id from public.lancamentos where compromisso_id = $1 and numero_parcela = 1), 333.34, '2030-02-10')",
      [id],
    );
    await expect(como("select public.replanejar_ano($1, 2030, 1, 900, '2030-03-01')", [id])).rejects.toThrow(/parcela paga/);
    await expect(como("select public.replanejar_ano($1, 2031, 1, 900, '2030-03-01')", [id])).rejects.toThrow(/precisa ser no ano/);
  });

  it("só conta anual pode ser replanejada", async () => {
    const id = await criar({ inicio: "2030-01-10" });
    await expect(como("select public.replanejar_ano($1, 2030, 1, 900, '2030-03-01')", [id])).rejects.toThrow(/contas anuais/);
  });
});

describe("editar_compromisso", () => {
  it("descrição muda em todas as parcelas; valor só nas pendentes", async () => {
    const id = await criar({ tipo: "fixo", inicio: "2030-01-10", total: null, valor: 100 });
    await gerar(id, "2030-03-31");
    await pagar(id, 1, 100, "2030-01-10");
    await como("select public.editar_compromisso($1, $2, 130, false)", [id, OUTRO_TEXTO]);

    const lista = await parcelas(id);
    expect(lista.map((p) => [p.status, p.valor])).toEqual([
      ["pago", "100.00"],
      ["pendente", "130.00"],
      ["pendente", "130.00"],
    ]);
    expect(lista.every((p) => p.descricao_enc === OUTRO_TEXTO)).toBe(true);
  });

  it("marcar \"valor muda todo mês\" vira estimativa nas pendentes", async () => {
    const id = await criar({ tipo: "fixo", inicio: "2030-01-10", total: null, valor: 100 });
    await gerar(id, "2030-02-28");
    await como("select public.editar_compromisso($1, $2, 100, true)", [id, TEXTO]);
    expect((await parcelas(id)).map((p) => p.valor_estimado)).toEqual([true, true]);
  });
});

describe("saldo devedor", () => {
  it("sem juros e sem saldo informado: soma das parcelas pendentes", async () => {
    const id = await criar({ inicio: "2030-01-10", total: 4, valor: 250 });
    await gerar(id);
    await pagar(id, 1, 250, "2030-01-10");
    expect(await saldo(id)).toBe("750.00");
  });

  it("com juros (Tabela Price): valor presente das pendentes", async () => {
    // 12 parcelas de 1.000 a 1% a.m. valem 11.255,08 hoje.
    const id = await criar({ tipo: "financiamento", inicio: "2030-01-10", total: 12, valor: 1000, taxa: 1 });
    await gerar(id);
    expect(await saldo(id)).toBe("11255.08");
  });

  it("saldo informado: cada parcela paga depois dele soma os juros do mês e abate o pago", async () => {
    const id = await criar({ tipo: "financiamento", inicio: "2030-02-10", total: 60, valor: 1200, taxa: 1, saldo: 40000, saldoEm: "2030-01-31" });
    await gerar(id);
    await pagar(id, 1, 1200, "2030-02-10");
    await pagar(id, 2, 1200, "2030-03-10");
    // 40000 × 1,01 − 1200 = 39200; 39200 × 1,01 − 1200 = 38392
    expect(await saldo(id)).toBe("38392.00");
  });

  it("pagamento antes da data do saldo informado não é abatido de novo", async () => {
    const id = await criar({ tipo: "consorcio", inicio: "2030-01-10", total: 10, valor: 500, saldo: 4000, saldoEm: "2030-01-31" });
    await gerar(id);
    await pagar(id, 1, 500, "2030-01-10");
    expect(await saldo(id)).toBe("4000.00");
  });

  it("encerrado ou sem prazo não tem saldo devedor", async () => {
    const assinatura = await criar({ tipo: "assinatura", inicio: "2030-01-10", total: null });
    expect(await saldo(assinatura)).toBeNull();
    const quitado = await criar({ inicio: "2030-01-10" });
    await gerar(quitado);
    await como("select public.quitar_compromisso($1, '2030-01-05', 280, $2)", [quitado, TEXTO]);
    expect(await saldo(quitado)).toBeNull();
  });
});

describe("vw_compromissos_resumo", () => {
  it("parcelas pagas contam as anteriores ao cadastro", async () => {
    const id = await criar({ tipo: "financiamento", inicio: "2030-01-10", total: 12, primeira: 5, valor: 300 });
    await gerar(id);
    await pagar(id, 5, 300, "2030-01-10");
    const [r] = await como<{ parcelas_pagas: number; parcelas_pendentes: number; total_pago: string; proximo_vencimento: string }>(
      `select parcelas_pagas::int, parcelas_pendentes::int, total_pago::text, proximo_vencimento::text
         from public.vw_compromissos_resumo where id = $1`,
      [id],
    );
    expect(r).toEqual({ parcelas_pagas: 5, parcelas_pendentes: 7, total_pago: "300.00", proximo_vencimento: "2030-02-10" });
  });
});

describe("divisão em parcelas: TypeScript e banco iguais", () => {
  it("dividirEmParcelas (tela) e valor_da_parcela (banco) dão os mesmos centavos", async () => {
    const { dividirEmParcelas } = await import("@/modules/compromissos/financeiro");
    for (const [total, n] of [[1000, 3], [1234.57, 7], [999.99, 12], [50, 1]] as const) {
      const banco = await como<{ v: string }>(
        "select public.valor_da_parcela($1, $2, j)::text as v from generate_series(1, $2) as j order by j",
        [total, n],
      );
      expect(banco.map((r) => Number(r.v))).toEqual(dividirEmParcelas(total, n, "2030-01-01").map((p) => p.valor));
    }
  });
});
