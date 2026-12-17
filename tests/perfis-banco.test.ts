import { beforeAll, describe, expect, it } from "vitest";
import { USUARIO_1, USUARIO_2, criarBanco } from "./banco";

let banco: Awaited<ReturnType<typeof criarBanco>>;

beforeAll(async () => {
  banco = await criarBanco();
}, 60_000);

describe("perfis", () => {
  it("cada um cria, lê e altera só o próprio perfil", async () => {
    await banco.como("authenticated", USUARIO_1, "insert into public.perfis (moeda) values ('EUR')");
    await banco.como("authenticated", USUARIO_1, "update public.perfis set onboarding_concluido_em = now()");

    const meu = await banco.como<{ moeda: string; concluido: boolean }>(
      "authenticated",
      USUARIO_1,
      "select moeda, onboarding_concluido_em is not null as concluido from public.perfis",
    );
    expect(meu).toEqual([{ moeda: "EUR", concluido: true }]);

    // O outro usuário não vê nem altera.
    expect(await banco.como("authenticated", USUARIO_2, "select * from public.perfis")).toEqual([]);
    await banco.como("authenticated", USUARIO_2, "update public.perfis set moeda = 'USD'");
    const depois = await banco.como<{ moeda: string }>("service_role", null, `select moeda from public.perfis where user_id = '${USUARIO_1}'`);
    expect(depois[0].moeda).toBe("EUR");
  });

  it("não cria perfil em nome de outra pessoa", async () => {
    await expect(
      banco.como("authenticated", USUARIO_2, `insert into public.perfis (user_id, moeda) values ('${USUARIO_1}', 'USD')`),
    ).rejects.toThrow();
  });

  it("aceita só código de moeda ISO (3 letras maiúsculas)", async () => {
    for (const moeda of ["real", "us$", "EU", "EURO", ""]) {
      await expect(banco.como("authenticated", USUARIO_2, "insert into public.perfis (moeda) values ($1)", [moeda])).rejects.toThrow();
    }
  });

  it("o usuário não apaga o próprio perfil", async () => {
    await expect(banco.como("authenticated", USUARIO_1, "delete from public.perfis")).rejects.toThrow();
  });

  it("visitante sem login não lê perfis", async () => {
    await expect(banco.como("anon", null, "select * from public.perfis")).rejects.toThrow();
  });
});

describe("aceites dos termos", () => {
  it("registra e lê o próprio aceite, mas não edita nem apaga", async () => {
    await banco.como(
      "authenticated",
      USUARIO_1,
      "insert into public.aceites_termos (termos_versao, politica_versao, origem) values ('2026-10-27', '2026-11-30', 'boas_vindas')",
    );
    const aceites = await banco.como<{ origem: string }>("authenticated", USUARIO_1, "select origem from public.aceites_termos");
    expect(aceites).toEqual([{ origem: "boas_vindas" }]);
    expect(await banco.como("authenticated", USUARIO_2, "select * from public.aceites_termos")).toEqual([]);

    await expect(banco.como("authenticated", USUARIO_1, "update public.aceites_termos set termos_versao = '2020-01-01'")).rejects.toThrow();
    await expect(banco.como("authenticated", USUARIO_1, "delete from public.aceites_termos")).rejects.toThrow();
  });

  it("recusa versão fora do formato e origem desconhecida", async () => {
    await expect(
      banco.como("authenticated", USUARIO_1, "insert into public.aceites_termos (termos_versao, politica_versao, origem) values ('ontem', '2026-11-30', 'cadastro')"),
    ).rejects.toThrow();
    await expect(
      banco.como("authenticated", USUARIO_1, "insert into public.aceites_termos (termos_versao, politica_versao, origem) values ('2026-10-27', '2026-11-30', 'outra')"),
    ).rejects.toThrow();
  });
});

describe("moeda do link de agenda", () => {
  it("devolve a moeda do dono do link e real para link desconhecido", async () => {
    const hash = "a".repeat(64);
    await banco.como("authenticated", USUARIO_1, "insert into public.agenda_links (token_hash) values ($1)", [hash]);

    const doLink = await banco.como<{ m: string }>("anon", null, "select public.moeda_da_agenda($1) as m", [hash]);
    expect(doLink[0].m).toBe("EUR");
    const outro = await banco.como<{ m: string }>("anon", null, "select public.moeda_da_agenda($1) as m", ["b".repeat(64)]);
    expect(outro[0].m).toBe("BRL");
  });
});
