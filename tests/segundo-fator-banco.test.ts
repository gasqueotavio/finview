import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { USUARIO_1, USUARIO_2, criarBanco } from "./banco";

// Quem ativou a verificação em duas etapas só acessa os dados com a sessão "aal2". USUARIO_1 ativou.

let banco: Awaited<ReturnType<typeof criarBanco>>;
const HASH = "a".repeat(64);
const aal1 = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => banco.como<T>("authenticated", USUARIO_1, sql, params);
const aal2 = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  banco.como<T>("authenticated", USUARIO_1, sql, params, { aal: "aal2" });
const NOVA = "insert into public.categorias (user_id, nome_enc, cor) values ($1, 'v1.x', '#ffffff')";

beforeAll(async () => {
  banco = await criarBanco();
  await banco.como("authenticated", USUARIO_1, NOVA, [USUARIO_1]);
  await banco.como("authenticated", USUARIO_2, NOVA, [USUARIO_2]);
}, 60_000);

beforeEach(async () => {
  await banco.db.exec(`
    delete from auth.mfa_factors; delete from public.codigos_recuperacao;
    insert into auth.mfa_factors (user_id, status) values ('${USUARIO_1}', 'verified');
    insert into public.codigos_recuperacao (user_id, hash) values ('${USUARIO_1}', '${HASH}');
  `);
});

describe("verificação em duas etapas no banco", () => {
  it("toda tabela acessível pelo usuário exige o segundo fator", async () => {
    const { rows } = await banco.db.query<{ tabela: string; exige: boolean }>(`
      select tablename as tabela, bool_or(permissive = 'RESTRICTIVE' and cmd = 'ALL' and qual like '%segundo_fator_ok%'
        and with_check like '%segundo_fator_ok%') as exige
      from pg_policies where schemaname = 'public' group by tablename`);
    expect(rows.length).toBeGreaterThanOrEqual(15);
    expect(rows.filter((r) => !r.exige)).toEqual([]);
  });

  it("só com a senha, não lê, não grava e não apaga nada", async () => {
    expect(await aal1("select id from public.categorias")).toEqual([]);
    await expect(aal1(NOVA, [USUARIO_1])).rejects.toThrow(/row-level security/);
    expect(await aal1("delete from public.categorias returning id")).toEqual([]);
    expect(await aal1("select hash from public.codigos_recuperacao")).toEqual([]);
  });

  it("depois do código, acessa normalmente (e só o que é seu)", async () => {
    expect(await aal2("select user_id from public.categorias")).toEqual([{ user_id: USUARIO_1 }]);
  });

  it("nada muda para quem não ativou, nem para quem começou e não concluiu", async () => {
    expect(await banco.como("authenticated", USUARIO_2, "select user_id from public.categorias")).toEqual([{ user_id: USUARIO_2 }]);
    await banco.db.exec("update auth.mfa_factors set status = 'unverified'");
    expect(await aal1("select user_id from public.categorias")).toEqual([{ user_id: USUARIO_1 }]);
  });

  it("as funções que contornam o RLS também exigem", async () => {
    for (const sql of [
      "select public.registrar_push('https://x.exemplo/1', 'p', 'a')",
      "select public.consumir_leitura_ia()",
      "select public.excluir_minha_conta()",
    ]) {
      await expect(aal1(sql), sql).rejects.toThrow(/duas etapas/);
    }
    await aal2("select public.registrar_push('https://x.exemplo/1', 'p', 'a')");
    expect(await aal2("select public.consumir_leitura_ia() as r")).toEqual([{ r: 9 }]);
  });

  it("o código de recuperação desliga a verificação, uma vez só", async () => {
    const usar = (hash: string) => aal1<{ ok: boolean }>("select public.usar_codigo_recuperacao($1) as ok", [hash]);
    expect(await usar("b".repeat(64))).toEqual([{ ok: false }]);
    expect(await aal1("select id from public.categorias")).toEqual([]);
    expect(await usar(HASH)).toEqual([{ ok: true }]);
    expect(await aal1("select user_id from public.categorias")).toEqual([{ user_id: USUARIO_1 }]);
    expect(await usar(HASH)).toEqual([{ ok: false }]);
  });

  it("o código de outra conta não serve, e só com a senha não dá para trocar o código", async () => {
    expect(await banco.como("authenticated", USUARIO_2, "select public.usar_codigo_recuperacao($1) as ok", [HASH])).toEqual([{ ok: false }]);
    expect(await aal1("update public.codigos_recuperacao set hash = $1 returning user_id", ["c".repeat(64)])).toEqual([]);
    await expect(
      aal1("insert into public.codigos_recuperacao (hash) values ($1) on conflict (user_id) do update set hash = excluded.hash", ["c".repeat(64)]),
    ).rejects.toThrow(/row-level security/);
  });
});
