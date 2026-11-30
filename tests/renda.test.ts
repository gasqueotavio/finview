import { beforeAll, describe, expect, it } from "vitest";
import { USUARIO_1, USUARIO_2, criarBanco } from "./banco";

let banco: Awaited<ReturnType<typeof criarBanco>>;
const TEXTO = "v1.iv.tag.dados";

async function criarRenda(userId: string, inicio: string, dia: number, valor = 5000, variavel = false) {
  const [{ id }] = await banco.como<{ id: string }>(
    "authenticated",
    userId,
    `insert into public.rendas (descricao_enc, valor, valor_variavel, dia_recebimento, inicio)
     values ($1, $2, $3, $4, $5) returning id`,
    [TEXTO, valor, variavel, dia, inicio],
  );
  return id;
}

const gerar = (userId: string, rendaId: string, horizonte: string | null = null) =>
  banco
    .como<{ n: number }>("authenticated", userId, "select public.gerar_recebimentos($1, $2) as n", [rendaId, horizonte])
    .then((r) => r[0].n);

const recebimentos = (userId: string, rendaId: string) =>
  banco.como<{ competencia: string; data_prevista: string; valor: string; valor_estimado: boolean; data_recebimento: string | null }>(
    "authenticated",
    userId,
    `select competencia::text, data_prevista::text, valor::text, valor_estimado, data_recebimento::text
       from public.recebimentos where renda_id = $1 order by competencia`,
    [rendaId],
  );

const mesAtual = async () =>
  (await banco.como<{ m: string }>("service_role", null, "select date_trunc('month', current_date)::date::text as m"))[0].m;

beforeAll(async () => {
  banco = await criarBanco();
}, 60_000);

describe("geração dos recebimentos", () => {
  it("gera um por mês e o dia 31 cai no último dia dos meses curtos", async () => {
    const id = await criarRenda(USUARIO_1, "2026-01-01", 31);
    expect(await gerar(USUARIO_1, id, "2026-04-15")).toBe(4);
    expect((await recebimentos(USUARIO_1, id)).map((r) => r.data_prevista)).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
      "2026-04-30",
    ]);
  });

  it("é idempotente: rodar de novo só acrescenta os meses que faltam", async () => {
    const id = await criarRenda(USUARIO_1, "2026-01-01", 5);
    expect(await gerar(USUARIO_1, id, "2026-03-01")).toBe(3);
    expect(await gerar(USUARIO_1, id, "2026-03-01")).toBe(0);
    expect(await gerar(USUARIO_1, id, "2026-05-01")).toBe(2);
  });

  it("sem horizonte, vai até 12 meses à frente", async () => {
    const atual = await mesAtual();
    const id = await criarRenda(USUARIO_1, atual, 5);
    expect(await gerar(USUARIO_1, id)).toBe(13);
  });

  it("renda de valor variável nasce como estimativa", async () => {
    const id = await criarRenda(USUARIO_1, "2026-01-01", 10, 1500, true);
    await gerar(USUARIO_1, id, "2026-01-01");
    expect((await recebimentos(USUARIO_1, id))[0].valor_estimado).toBe(true);
  });

  it("rejeita início fora do dia 1 e dia inválido", async () => {
    await expect(criarRenda(USUARIO_1, "2026-01-15", 5)).rejects.toThrow(/check constraint/);
    await expect(criarRenda(USUARIO_1, "2026-01-01", 32)).rejects.toThrow(/check constraint/);
  });
});

describe("edição e encerramento", () => {
  it("editar muda só os meses a partir do atual que ainda não foram recebidos", async () => {
    const atual = await mesAtual();
    const id = await criarRenda(USUARIO_1, "2020-01-01", 5);
    await gerar(USUARIO_1, id);
    // O mês atual já foi recebido: fica como estava.
    await banco.como(
      "authenticated",
      USUARIO_1,
      "update public.recebimentos set data_recebimento = data_prevista, valor_recebido = valor where renda_id = $1 and competencia = $2",
      [id, atual],
    );

    await banco.como("authenticated", USUARIO_1, "select public.editar_renda($1, $2, 6200, false, 10)", [id, TEXTO]);

    const linhas = await recebimentos(USUARIO_1, id);
    const passado = linhas.find((r) => r.competencia === "2020-01-01")!;
    const recebido = linhas.find((r) => r.competencia === atual)!;
    const futuros = linhas.filter((r) => r.competencia > atual);

    expect(passado).toMatchObject({ valor: "5000.00", data_prevista: "2020-01-05" });
    expect(recebido.valor).toBe("5000.00");
    expect(futuros.length).toBe(12);
    expect(futuros.every((r) => r.valor === "6200.00" && r.data_prevista.endsWith("-10"))).toBe(true);
  });

  it("encerrar apaga os recebimentos futuros pendentes e mantém o histórico", async () => {
    const id = await criarRenda(USUARIO_1, "2026-01-01", 5);
    await gerar(USUARIO_1, id, "2026-06-01");
    await banco.como(
      "authenticated",
      USUARIO_1,
      "update public.recebimentos set data_recebimento = data_prevista, valor_recebido = valor where renda_id = $1 and competencia = '2026-01-01'",
      [id],
    );

    await banco.como("authenticated", USUARIO_1, "select public.encerrar_renda($1, '2026-03-01')", [id]);

    expect((await recebimentos(USUARIO_1, id)).map((r) => r.competencia)).toEqual(["2026-01-01", "2026-02-01"]);
    // Renda encerrada não gera mais nada.
    expect(await gerar(USUARIO_1, id, "2027-01-01")).toBe(0);
    await expect(banco.como("authenticated", USUARIO_1, "select public.encerrar_renda($1)", [id])).rejects.toThrow(/já encerrada/);
  });

  it("recebido exige data e valor juntos", async () => {
    const id = await criarRenda(USUARIO_1, "2026-01-01", 5);
    await gerar(USUARIO_1, id, "2026-01-01");
    await expect(
      banco.como("authenticated", USUARIO_1, "update public.recebimentos set data_recebimento = '2026-01-05' where renda_id = $1", [id]),
    ).rejects.toThrow(/check constraint/);
  });
});

describe("isolamento entre usuários", () => {
  it("cada um só vê e altera as próprias rendas", async () => {
    const id = await criarRenda(USUARIO_1, "2026-01-01", 5);
    await gerar(USUARIO_1, id, "2026-02-01");

    expect(await banco.como("authenticated", USUARIO_2, "select 1 from public.rendas where id = $1", [id])).toHaveLength(0);
    expect(await recebimentos(USUARIO_2, id)).toHaveLength(0);
    await expect(gerar(USUARIO_2, id)).rejects.toThrow(/não encontrada/);
    await expect(
      banco.como("authenticated", USUARIO_2, "select public.editar_renda($1, $2, 1, false, 1)", [id, TEXTO]),
    ).rejects.toThrow(/não encontrada/);
  });

  it("não dá para pendurar um recebimento na renda de outra pessoa", async () => {
    const id = await criarRenda(USUARIO_1, "2026-01-01", 5);
    await expect(
      banco.como(
        "authenticated",
        USUARIO_2,
        "insert into public.recebimentos (renda_id, descricao_enc, valor, competencia, data_prevista) values ($1, $2, 10, '2027-01-01', '2027-01-05')",
        [id, TEXTO],
      ),
    ).rejects.toThrow(/foreign key/);
  });

  it("visitante sem login não toca em nada e ninguém roda a geração de todos", async () => {
    await expect(banco.como("anon", null, "select 1 from public.rendas")).rejects.toThrow(/permission denied/);
    await expect(banco.como("anon", null, "select 1 from public.recebimentos")).rejects.toThrow(/permission denied/);
    await expect(
      banco.como("authenticated", USUARIO_1, "select public.gerar_recebimentos_recorrentes()"),
    ).rejects.toThrow(/permission denied/);
  });

  it("excluir a conta apaga rendas e recebimentos", async () => {
    await banco.como("authenticated", USUARIO_1, "select public.excluir_minha_conta()");
    const [{ n }] = await banco.como<{ n: number }>(
      "service_role",
      null,
      "select (select count(*) from public.rendas where user_id = $1) + (select count(*) from public.recebimentos where user_id = $1) as n",
      [USUARIO_1],
    );
    expect(Number(n)).toBe(0);
  });
});
