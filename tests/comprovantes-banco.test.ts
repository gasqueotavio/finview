import { beforeAll, describe, expect, it } from "vitest";
import { USUARIO_1, USUARIO_2, criarBanco } from "./banco";

let banco: Awaited<ReturnType<typeof criarBanco>>;
const TEXTO = "v1.iv.tag.dados";

const caminho = (userId: string) => `${userId}/${crypto.randomUUID()}`;

async function criarLancamento(userId: string) {
  const [{ id }] = await banco.como<{ id: string }>(
    "authenticated",
    userId,
    "insert into public.lancamentos (descricao_enc, valor, data_vencimento) values ($1, 10, '2026-11-10') returning id",
    [TEXTO],
  );
  return id;
}

const anexar = (userId: string, lancamentoId: string, c = caminho(userId), dono = userId) =>
  banco.como(
    "authenticated",
    userId,
    "insert into public.comprovantes (user_id, lancamento_id, caminho, nome_enc, tipo, tamanho) values ($1, $2, $3, $4, 'application/pdf', 1000)",
    [dono, lancamentoId, c, TEXTO],
  );

const fila = async () =>
  (await banco.como<{ caminho: string }>("service_role", null, "select caminho from public.arquivos_para_apagar")).map((r) => r.caminho);

beforeAll(async () => {
  banco = await criarBanco();
}, 60_000);

describe("comprovantes", () => {
  it("o dono anexa e vê; outra pessoa não vê", async () => {
    const l = await criarLancamento(USUARIO_1);
    await anexar(USUARIO_1, l);
    const meus = await banco.como("authenticated", USUARIO_1, "select id from public.comprovantes where lancamento_id = $1", [l]);
    const alheios = await banco.como("authenticated", USUARIO_2, "select id from public.comprovantes where lancamento_id = $1", [l]);
    expect(meus).toHaveLength(1);
    expect(alheios).toHaveLength(0);
  });

  it("não anexa no lançamento de outra pessoa nem fora da própria pasta", async () => {
    const l = await criarLancamento(USUARIO_1);
    // Lançamento alheio: a FK composta (lancamento_id, user_id) não fecha.
    await expect(anexar(USUARIO_2, l)).rejects.toThrow();
    // Caminho na pasta de outra pessoa.
    const meu = await criarLancamento(USUARIO_2);
    await expect(anexar(USUARIO_2, meu, caminho(USUARIO_1))).rejects.toThrow();
    // Em nome de outra pessoa (RLS).
    await expect(anexar(USUARIO_2, l, caminho(USUARIO_1), USUARIO_1)).rejects.toThrow();
  });

  it("não deixa editar um comprovante", async () => {
    await expect(
      banco.como("authenticated", USUARIO_1, "update public.comprovantes set tipo = 'image/png'"),
    ).rejects.toThrow(/permission denied/);
  });

  it("limita a 5 arquivos por lançamento", async () => {
    const l = await criarLancamento(USUARIO_1);
    for (let i = 0; i < 5; i++) await anexar(USUARIO_1, l);
    await expect(anexar(USUARIO_1, l)).rejects.toThrow(/Limite de 5 arquivos/);
  });

  it("excluir o lançamento apaga os comprovantes e põe os arquivos na fila", async () => {
    const l = await criarLancamento(USUARIO_1);
    const c = caminho(USUARIO_1);
    await anexar(USUARIO_1, l, c);
    await banco.como("authenticated", USUARIO_1, "delete from public.lancamentos where id = $1", [l]);

    const restantes = await banco.como("authenticated", USUARIO_1, "select id from public.comprovantes where lancamento_id = $1", [l]);
    expect(restantes).toHaveLength(0);
    expect(await fila()).toContain(c);
  });

  it("a fila é invisível para o usuário", async () => {
    await expect(banco.como("authenticated", USUARIO_1, "select * from public.arquivos_para_apagar")).rejects.toThrow(
      /permission denied/,
    );
  });

  it("a view de lançamentos traz o código para pagamento", async () => {
    const l = await criarLancamento(USUARIO_1);
    await banco.como("authenticated", USUARIO_1, "update public.lancamentos set codigo_pagamento_enc = $1 where id = $2", [TEXTO, l]);
    const [linha] = await banco.como<{ codigo_pagamento_enc: string; situacao: string }>(
      "authenticated",
      USUARIO_1,
      "select codigo_pagamento_enc, situacao from public.vw_lancamentos where id = $1",
      [l],
    );
    expect(linha.codigo_pagamento_enc).toBe(TEXTO);
    expect(linha.situacao).toBeTruthy();
  });
});
