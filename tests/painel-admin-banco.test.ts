import { beforeAll, describe, expect, it } from "vitest";
import { criarBanco, USUARIO_1, USUARIO_2 } from "./banco";

// Painel de administração: só administrador com o segundo fator (aal2) vê ou faz algo, cada ação
// fica na auditoria, e nada do que o painel lê traz dados financeiros.

const ADMIN = "33333333-3333-3333-3333-333333333333";
const COMUM = USUARIO_1;
const ALVO = USUARIO_2;

let banco: Awaited<ReturnType<typeof criarBanco>>;

const comoAdmin = <T = Record<string, unknown>>(sql: string, params: unknown[] = [], aal: "aal1" | "aal2" = "aal2") =>
  banco.como<T>("authenticated", ADMIN, sql, params, { aal });

beforeAll(async () => {
  banco = await criarBanco();
  await banco.db.exec(`
    insert into auth.users (id, email, raw_app_meta_data, last_sign_in_at)
      values ('${ADMIN}', 'admin@exemplo.com', '{"providers":["email"]}', now());
    insert into auth.mfa_factors (user_id, status) values ('${ADMIN}', 'verified');
    insert into public.administradores (user_id) values ('${ADMIN}');
    update auth.users set raw_app_meta_data = '{"providers":["email","google"]}', last_sign_in_at = now() where id = '${ALVO}';
    insert into auth.mfa_factors (user_id, status) values ('${ALVO}', 'verified');
    insert into auth.sessions (user_id) values ('${ALVO}'), ('${ALVO}');
    insert into public.codigos_recuperacao (user_id, hash) values ('${ALVO}', repeat('a', 64));
  `);
}, 60_000);

describe("quem pode usar o painel", () => {
  it("administrador com o segundo fator vê o resumo", async () => {
    const [{ admin_resumo: resumo }] = await comoAdmin<{ admin_resumo: Record<string, number> }>("select public.admin_resumo()");
    expect(resumo.contas).toBe(3);
    expect(resumo.com_duas_etapas).toBe(2);
  });

  it("administrador sem o segundo fator nesta sessão não vê nada", async () => {
    await expect(comoAdmin("select public.admin_resumo()", [], "aal1")).rejects.toThrow("Acesso negado");
  });

  it("conta comum, mesmo com aal2, não vê nada nem age", async () => {
    await expect(banco.como("authenticated", COMUM, "select public.admin_resumo()", [], { aal: "aal2" })).rejects.toThrow(
      "Acesso negado",
    );
    await expect(
      banco.como("authenticated", COMUM, "select public.admin_bloquear($1, 'teste')", [ALVO], { aal: "aal2" }),
    ).rejects.toThrow("Acesso negado");
  });

  it("anônimo não chega nas funções", async () => {
    await expect(banco.como("anon", null, "select public.admin_usuarios()")).rejects.toThrow(/permission denied/);
  });

  it("as tabelas do painel não abrem para o usuário", async () => {
    for (const tabela of ["administradores", "eventos_seguranca", "auditoria_admin"]) {
      await expect(banco.como("authenticated", COMUM, `select * from public.${tabela}`)).rejects.toThrow(/permission denied/);
    }
    // Nem o próprio administrador se inclui pelo app.
    await expect(
      banco.como("authenticated", COMUM, "insert into public.administradores (user_id) values ($1)", [COMUM], { aal: "aal2" }),
    ).rejects.toThrow(/permission denied/);
  });

  it("só o servidor grava eventos de segurança", async () => {
    await expect(
      banco.como("authenticated", COMUM, "select public.registrar_evento_seguranca('login', $1)", [COMUM]),
    ).rejects.toThrow(/permission denied/);
    await banco.como("service_role", null, "select public.registrar_evento_seguranca('login_falhou', null, ' DOIS@exemplo.com ')");
    await banco.como("service_role", null, "select public.registrar_evento_seguranca('login_falhou', null, 'ninguem@exemplo.com')");
    const eventos = await comoAdmin<{ user_id: string | null; email: string | null }>(
      "select user_id, email from public.admin_eventos(null, 'login_falhou')",
    );
    expect(eventos).toEqual(
      expect.arrayContaining([
        { user_id: ALVO, email: "dois@exemplo.com" },
        { user_id: null, email: null },
      ]),
    );
  });
});

describe("sou_administrador (botão em Minha conta)", () => {
  it("responde só sobre a própria conta, e pede o código de quem tem duas etapas", async () => {
    const sou = async (id: string, aal: "aal1" | "aal2") =>
      (await banco.como<{ r: boolean }>("authenticated", id, "select public.sou_administrador() as r", [], { aal }))[0].r;
    expect(await sou(ADMIN, "aal2")).toBe(true);
    expect(await sou(ADMIN, "aal1")).toBe(false);
    expect(await sou(COMUM, "aal1")).toBe(false);
    await expect(banco.como("anon", null, "select public.sou_administrador()")).rejects.toThrow(/permission denied/);
  });
});

describe("o que o painel lê", () => {
  it("a lista de contas traz só dados operacionais", async () => {
    const [linha] = await comoAdmin<Record<string, unknown>>("select * from public.admin_usuarios('dois@')");
    expect(Object.keys(linha).sort()).toEqual(
      [
        "administrador", "boas_vindas_feitas", "bloqueado_ate", "criado_em", "duas_etapas", "email", "email_confirmado",
        "id", "leituras_ia_30_dias", "provedores", "sessoes_ativas", "total", "ultimo_acesso",
      ].sort(),
    );
    expect(linha).toMatchObject({ id: ALVO, duas_etapas: true, sessoes_ativas: 2, provedores: ["email", "google"], total: 1 });
  });

  it("a busca trata % e _ como texto", async () => {
    expect(await comoAdmin("select id from public.admin_usuarios('%')")).toEqual([]);
  });

  it("cadastros por dia incluem os dias sem cadastro", async () => {
    const dias = await comoAdmin<{ cadastros: number }>("select * from public.admin_cadastros_por_dia(7)");
    expect(dias).toHaveLength(7);
    expect(dias.at(-1)?.cadastros).toBe(3);
  });

  it("a saúde funciona sem o pg_cron", async () => {
    const [{ admin_saude: saude }] = await comoAdmin<{ admin_saude: { cron: unknown[]; erros: unknown[] } }>(
      "select public.admin_saude()",
    );
    expect(saude.cron).toEqual([]);
  });
});

describe("ações do painel", () => {
  it("pedem um motivo e não valem para a própria conta nem para outro administrador", async () => {
    await expect(comoAdmin("select public.admin_encerrar_sessoes($1, '')", [ALVO])).rejects.toThrow("Diga o motivo");
    await expect(comoAdmin("select public.admin_bloquear($1, 'teste')", [ADMIN])).rejects.toThrow("Escolha outra conta");
    await expect(comoAdmin("select public.admin_bloquear(gen_random_uuid(), 'teste')")).rejects.toThrow("Conta não encontrada");
  });

  it("desligar as duas etapas apaga o fator e o código de recuperação", async () => {
    await comoAdmin("select public.admin_desligar_duas_etapas($1, 'perdeu o celular')", [ALVO]);
    const fatores = await banco.db.query("select 1 from auth.mfa_factors where user_id = $1", [ALVO]);
    const codigos = await banco.db.query("select 1 from public.codigos_recuperacao where user_id = $1", [ALVO]);
    expect(fatores.rows).toHaveLength(0);
    expect(codigos.rows).toHaveLength(0);
  });

  it("bloquear marca a conta e derruba as sessões; desbloquear devolve o acesso", async () => {
    await comoAdmin("select public.admin_bloquear($1, 'uso indevido')", [ALVO]);
    const [bloqueada] = await comoAdmin<{ bloqueado_ate: Date | null; sessoes_ativas: number }>(
      "select bloqueado_ate, sessoes_ativas from public.admin_usuarios($1)",
      [ALVO],
    );
    expect(bloqueada.bloqueado_ate).not.toBeNull();
    expect(bloqueada.sessoes_ativas).toBe(0);

    await comoAdmin("select public.admin_desbloquear($1, 'resolvido')", [ALVO]);
    const [livre] = await comoAdmin<{ bloqueado_ate: Date | null }>("select bloqueado_ate from public.admin_usuarios($1)", [ALVO]);
    expect(livre.bloqueado_ate).toBeNull();
  });

  it("cada ação fica na auditoria, com quem fez e o motivo", async () => {
    const auditoria = await comoAdmin<{ acao: string; admin_email: string; alvo_email: string; motivo: string }>(
      "select acao, admin_email, alvo_email, motivo from public.admin_auditoria() order by id",
    );
    expect(auditoria).toEqual([
      { acao: "desligar_duas_etapas", admin_email: "admin@exemplo.com", alvo_email: "dois@exemplo.com", motivo: "perdeu o celular" },
      { acao: "bloquear", admin_email: "admin@exemplo.com", alvo_email: "dois@exemplo.com", motivo: "uso indevido" },
      { acao: "desbloquear", admin_email: "admin@exemplo.com", alvo_email: "dois@exemplo.com", motivo: "resolvido" },
    ]);
  });

  it("uma ação recusada não fica na auditoria", async () => {
    await expect(comoAdmin("select public.admin_excluir_conta($1, 'x')", [ALVO])).rejects.toThrow();
    const [{ n }] = await banco.db.query<{ n: number }>("select count(*)::int as n from public.auditoria_admin").then((r) => r.rows);
    expect(n).toBe(3);
  });

  it("excluir a pedido apaga a conta; na auditoria fica só o id", async () => {
    await comoAdmin("select public.admin_excluir_conta($1, 'pediu por e-mail')", [ALVO]);
    expect((await banco.db.query("select 1 from auth.users where id = $1", [ALVO])).rows).toHaveLength(0);
    const auditoria = await comoAdmin<{ acao: string; alvo_id: string; alvo_email: string | null }>(
      "select acao, alvo_id, alvo_email from public.admin_auditoria() order by id",
    );
    expect(auditoria.every((a) => a.alvo_id === ALVO && a.alvo_email === null)).toBe(true);
    expect(auditoria.at(-1)?.acao).toBe("excluir_conta");
  });
});

describe("entradas no painel no registro de segurança", () => {
  // ALVO foi excluída acima: aqui entra uma conta nova, com duas etapas, que não é administradora.
  const OUTRA = "44444444-4444-4444-4444-444444444444";
  beforeAll(async () => {
    await banco.db.exec(`
      insert into auth.users (id, email) values ('${OUTRA}', 'outra@exemplo.com');
      insert into auth.mfa_factors (user_id, status) values ('${OUTRA}', 'verified');
    `);
  });

  const registrar = (user: string | null, tipo: string | null, aal: "aal1" | "aal2" = "aal1") =>
    banco.como(user ? "authenticated" : "anon", user, "select public.registrar_evento_painel($1)", [tipo], { aal });
  const eventosDe = async (user: string) =>
    (await comoAdmin<{ tipo: string }>("select tipo from public.admin_eventos($1)", [user])).map((e) => e.tipo);

  it("a própria sessão registra código errado e recusa, mesmo antes do segundo fator", async () => {
    await registrar(OUTRA, "painel_codigo_falhou");
    await registrar(OUTRA, "painel_recusado", "aal2");
    expect(await eventosDe(OUTRA)).toEqual(expect.arrayContaining(["painel_codigo_falhou", "painel_recusado"]));
  });

  it("'entrou' só vale para administrador com o segundo fator", async () => {
    await expect(registrar(OUTRA, "painel_entrou", "aal2")).rejects.toThrow("Acesso negado");
    await expect(registrar(ADMIN, "painel_entrou", "aal1")).rejects.toThrow("Acesso negado");
    await registrar(ADMIN, "painel_entrou", "aal2");
    expect(await eventosDe(ADMIN)).toContain("painel_entrou");
  });

  it("só os tipos do painel, e nunca sem sessão", async () => {
    await expect(registrar(COMUM, "login")).rejects.toThrow("Tipo de evento inválido");
    await expect(registrar(COMUM, null)).rejects.toThrow("Tipo de evento inválido");
    await expect(registrar(null, "painel_recusado")).rejects.toThrow(/permission denied/);
  });

  it("passado o limite, ignora sem erro", async () => {
    for (let i = 0; i < 25; i++) await registrar(COMUM, "painel_codigo_falhou");
    expect((await eventosDe(COMUM)).filter((t) => t === "painel_codigo_falhou")).toHaveLength(20);
  });

  it("códigos errados no painel contam nos logins falhos do resumo", async () => {
    const [{ admin_resumo: resumo }] = await comoAdmin<{ admin_resumo: Record<string, number> }>("select public.admin_resumo()");
    expect(resumo.logins_falhos_24h).toBeGreaterThanOrEqual(21);
  });
});
