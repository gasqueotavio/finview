import { beforeAll, describe, expect, it } from "vitest";
import { USUARIO_1, criarBanco } from "./banco";

// "Atrasado" é decidido com o dia de Brasília, não o dia UTC do banco (QA de 01/12/2026).
let banco: Awaited<ReturnType<typeof criarBanco>>;
const TEXTO = "v1.iv.tag.dados";

beforeAll(async () => {
  banco = await criarBanco();
}, 60_000);

describe("hoje em Brasília", () => {
  it("hoje_brasilia() é a data de São Paulo", async () => {
    const [r] = await banco.como<{ igual: boolean }>(
      "service_role",
      null,
      "select public.hoje_brasilia() = (now() at time zone 'America/Sao_Paulo')::date as igual",
    );
    expect(r.igual).toBe(true);
  });

  it("views e funções que decidem 'atrasado' usam hoje_brasilia(), não current_date", async () => {
    const definicoes = await banco.como<{ nome: string; def: string }>(
      "service_role",
      null,
      `select 'vw_lancamentos' as nome, pg_get_viewdef('public.vw_lancamentos') as def
       union all select 'vw_resumo_mensal', pg_get_viewdef('public.vw_resumo_mensal')
       union all select 'vw_compromissos_resumo', pg_get_viewdef('public.vw_compromissos_resumo')
       union all select 'saldo_devedor_atual', pg_get_functiondef('public.saldo_devedor_atual'::regproc)
       union all select 'editar_renda', pg_get_functiondef('public.editar_renda'::regproc)`,
    );
    for (const { nome, def } of definicoes) {
      expect(def, nome).not.toMatch(/current_date|CURRENT_DATE/);
    }
  });

  it("conta que vence hoje (Brasília) está pendente; a de ontem, atrasada", async () => {
    await banco.como(
      "authenticated",
      USUARIO_1,
      `insert into public.lancamentos (descricao_enc, valor, data_vencimento)
       values ($1, 10, public.hoje_brasilia()), ($1, 20, public.hoje_brasilia() - 1)`,
      [TEXTO],
    );
    const linhas = await banco.como<{ valor: string; situacao: string }>(
      "authenticated",
      USUARIO_1,
      "select valor::text, situacao from public.vw_lancamentos order by valor",
    );
    expect(linhas).toEqual([
      { valor: "10.00", situacao: "pendente" },
      { valor: "20.00", situacao: "atrasado" },
    ]);
  });
});
