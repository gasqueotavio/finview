import { beforeAll, describe, expect, it } from "vitest";
import { USUARIO_1, USUARIO_2, criarBanco } from "./banco";

// Quem já usava o FinView passa pelas boas-vindas (migrations 24 e 25) sem perder nem
// duplicar nada do que tinha cadastrado.

let banco: Awaited<ReturnType<typeof criarBanco>>;
const TEXTO = "v1.iv.tag.dados";

type Contagem = { rendas: number; recebimentos: number; compromissos: number; lancamentos: number; pagos: number };

const contar = () =>
  banco
    .como<Contagem>(
      "authenticated",
      USUARIO_1,
      `select (select count(*) from public.rendas)::int as rendas,
              (select count(*) from public.recebimentos)::int as recebimentos,
              (select count(*) from public.compromissos)::int as compromissos,
              (select count(*) from public.lancamentos)::int as lancamentos,
              (select count(*) from public.lancamentos where status = 'pago')::int as pagos`,
    )
    .then((r) => r[0]);

let antes: Contagem;

beforeAll(async () => {
  // Banco como estava antes das boas-vindas, com um usuário que já usava o app.
  banco = await criarBanco({ antesDe: "20261217000024" });
  await banco.como("authenticated", USUARIO_1, "insert into public.categorias (chave, nome_enc, cor) values ('moradia', $1, '#0ea5e9')", [TEXTO]);

  const [{ id: renda }] = await banco.como<{ id: string }>(
    "authenticated",
    USUARIO_1,
    `insert into public.rendas (descricao_enc, valor, dia_recebimento, inicio)
     values ($1, 5000, 5, date_trunc('month', current_date)::date) returning id`,
    [TEXTO],
  );
  await banco.como("authenticated", USUARIO_1, "select public.gerar_recebimentos($1)", [renda]);

  const [{ id: compromisso }] = await banco.como<{ id: string }>(
    "authenticated",
    USUARIO_1,
    `insert into public.compromissos (tipo, frequencia, descricao_enc, valor_parcela, data_vencimento_inicial)
     values ('fixo', 'mensal', $1, 1200, date_trunc('month', current_date)::date + 9) returning id`,
    [TEXTO],
  );
  await banco.como("authenticated", USUARIO_1, "select public.gerar_lancamentos($1)", [compromisso]);
  // Uma conta já paga, para conferir que o pagamento continua lá.
  await banco.como(
    "authenticated",
    USUARIO_1,
    `update public.lancamentos set status = 'pago', data_pagamento = data_vencimento, valor_pago = valor
      where id = (select id from public.lancamentos order by data_vencimento limit 1)`,
  );

  antes = await contar();
  await banco.aplicarRestantes();
}, 60_000);

describe("boas-vindas para quem já usava o FinView", () => {
  it("o usuário antigo fica com as boas-vindas pendentes", async () => {
    const perfil = await banco.como<{ moeda: string; pendente: boolean }>(
      "authenticated",
      USUARIO_1,
      "select moeda, onboarding_concluido_em is null as pendente from public.perfis",
    );
    expect(perfil).toEqual([{ moeda: "BRL", pendente: true }]);
  });

  it("nenhuma renda, recebimento, conta, lançamento ou pagamento muda", async () => {
    expect(antes.rendas).toBe(1);
    expect(antes.compromissos).toBe(1);
    expect(antes.pagos).toBe(1);
    expect(await contar()).toEqual(antes);
  });

  it("quem já concluiu as boas-vindas de verdade não volta para elas", async () => {
    // Simula o fim das boas-vindas e reaplica a regra da migration 25.
    await banco.como(
      "authenticated",
      USUARIO_2,
      "insert into public.aceites_termos (termos_versao, politica_versao, origem) values ('2026-10-27', '2026-11-30', 'boas_vindas')",
    );
    await banco.como("authenticated", USUARIO_2, "insert into public.perfis (moeda, onboarding_concluido_em) values ('USD', now())");
    await banco.db.exec(`
      update public.perfis p set onboarding_concluido_em = null
       where p.onboarding_concluido_em is not null
         and not exists (select 1 from public.aceites_termos a where a.user_id = p.user_id and a.origem = 'boas_vindas');
    `);
    const [p] = await banco.como<{ concluido: boolean }>(
      "authenticated",
      USUARIO_2,
      "select onboarding_concluido_em is not null as concluido from public.perfis",
    );
    expect(p.concluido).toBe(true);
  });
});
