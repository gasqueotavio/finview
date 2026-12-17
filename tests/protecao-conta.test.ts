import { randomBytes } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { opcoesDosCookiesDeSessao } from "@/shared/db/cookies";
import { montarCsp } from "@/shared/csp";
import { criarMarca } from "@/shared/marca-assinada";
import { DURACAO_EXPORTACAO_S, criarLiberacao, liberacaoValida } from "@/modules/conta/liberacao";
import { entrouComGoogleAgora, metodoDe } from "@/modules/conta/login-recente";

const DONO = "11111111-1111-1111-1111-111111111111";
const OUTRO = "22222222-2222-2222-2222-222222222222";

const getClaims = vi.fn();
const entrarComSenha = vi.fn();
const sairAvulso = vi.fn();
const rpc = vi.fn();
const rpcAvulso = vi.fn();
const sair = vi.fn();
const gravarCookie = vi.fn();

vi.mock("@/shared/db/server", () => ({ createClient: async () => ({ auth: { getClaims, signOut: sair }, rpc }) }));
vi.mock("@/shared/db/publico", () => ({
  createPublicClient: () => ({ auth: { signInWithPassword: entrarComSenha, signOut: sairAvulso }, rpc: rpcAvulso }),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: gravarCookie }) }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/modules/lancamentos/server", () => ({ apagarArquivosPendentes: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (destino: string) => {
    throw new Error(`redirect:${destino}`);
  },
}));

const { excluirConta, liberarExportacao } = await import("@/modules/conta/acoes");

const agoraS = () => Math.floor(Date.now() / 1000);
const logado = (providers: string[], amr: unknown[] = []) =>
  getClaims.mockResolvedValue({ data: { claims: { sub: DONO, email: "ana@exemplo.com", app_metadata: { providers }, amr } }, error: null });
const formulario = (campos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
};

beforeAll(() => {
  process.env.FINVIEW_ENCRYPTION_KEY ??= randomBytes(32).toString("base64");
});
beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockResolvedValue({ error: null });
  rpcAvulso.mockResolvedValue({ error: null });
});

describe("excluir a conta", () => {
  it("com a senha certa, apaga usando a sessão que acabou de entrar", async () => {
    logado(["email"]);
    entrarComSenha.mockResolvedValue({ data: { user: { id: DONO } }, error: null });
    await expect(excluirConta({}, formulario({ confirmacao: "excluir", senha: "certa", captchaToken: "t" }))).rejects.toThrow("redirect:/login?conta=excluida");
    expect(entrarComSenha).toHaveBeenCalledWith({ email: "ana@exemplo.com", password: "certa", options: { captchaToken: "t" } });
    expect(rpcAvulso).toHaveBeenCalledWith("excluir_minha_conta");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("se o banco recusar, avisa e encerra a sessão aberta só para conferir", async () => {
    logado(["email"]);
    entrarComSenha.mockResolvedValue({ data: { user: { id: DONO } }, error: null });
    rpcAvulso.mockResolvedValue({ error: { message: "x" } });
    expect((await excluirConta({}, formulario({ confirmacao: "EXCLUIR", senha: "certa" }))).mensagem).toContain("Não foi possível");
    expect(sairAvulso).toHaveBeenCalledWith({ scope: "local" });
    expect(sair).not.toHaveBeenCalled();
  });

  it("com a senha errada ou sem senha, não apaga nada", async () => {
    logado(["email"]);
    entrarComSenha.mockResolvedValue({ data: { user: null }, error: { code: "invalid_credentials" } });
    expect(await excluirConta({}, formulario({ confirmacao: "EXCLUIR", senha: "errada" }))).toEqual({ mensagem: "Senha incorreta." });
    expect(await excluirConta({}, formulario({ confirmacao: "EXCLUIR" }))).toEqual({ mensagem: "Digite sua senha." });
    expect(rpcAvulso).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("sem digitar EXCLUIR, nem chega a conferir a senha", async () => {
    logado(["email"]);
    expect((await excluirConta({}, formulario({ senha: "certa" }))).mensagem).toContain("EXCLUIR");
    expect(entrarComSenha).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("conta só com Google: exige ter entrado de novo há pouco", async () => {
    logado(["google"], [{ method: "oauth", timestamp: agoraS() - 3600 }]);
    expect((await excluirConta({}, formulario({ confirmacao: "EXCLUIR", senha: "qualquer" }))).mensagem).toContain("Google");
    expect(rpc).not.toHaveBeenCalled();

    logado(["google"], [{ method: "oauth", timestamp: agoraS() - 60 }]);
    await expect(excluirConta({}, formulario({ confirmacao: "EXCLUIR" }))).rejects.toThrow("redirect:");
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});

describe("baixar os dados", () => {
  it("só libera o download depois da senha certa", async () => {
    logado(["email", "google"]);
    entrarComSenha.mockResolvedValue({ data: { user: null }, error: { code: "invalid_credentials" } });
    expect(await liberarExportacao({}, formulario({ senha: "errada" }))).toEqual({ mensagem: "Senha incorreta." });
    expect(gravarCookie).not.toHaveBeenCalled();

    entrarComSenha.mockResolvedValue({ data: { user: { id: DONO } }, error: null });
    expect(await liberarExportacao({}, formulario({ senha: "certa" }))).toEqual({ liberado: true });
    expect(sairAvulso).toHaveBeenCalledWith({ scope: "local" });
    const [, valor, opcoes] = gravarCookie.mock.calls[0];
    expect(liberacaoValida(valor, DONO)).toBe(true);
    expect(opcoes).toMatchObject({ httpOnly: true, sameSite: "strict" });
  });

  it("a liberação vence, é de uma conta só e não aceita marca de outra finalidade", () => {
    const agora = Date.UTC(2026, 11, 17, 12);
    const valor = criarLiberacao(DONO, agora);
    expect(liberacaoValida(valor, DONO, agora + 60_000)).toBe(true);
    expect(liberacaoValida(valor, DONO, agora + DURACAO_EXPORTACAO_S * 1000 + 1)).toBe(false);
    expect(liberacaoValida(valor, OUTRO, agora)).toBe(false);
    expect(liberacaoValida(criarMarca("recuperacao-de-senha", DONO, 600, agora), DONO, agora)).toBe(false);
    expect(liberacaoValida(undefined, DONO, agora)).toBe(false);
  });
});

describe("como confirmar a identidade", () => {
  it("pede a senha para quem tem senha; Google só para quem não tem", () => {
    expect(metodoDe(["google"])).toBe("google");
    expect(metodoDe(["email", "google"])).toBe("senha");
    expect(metodoDe(["email"])).toBe("senha");
    expect(metodoDe(undefined)).toBe("senha");
  });

  it("só vale login com Google, recente e com hora plausível", () => {
    const agora = Date.UTC(2026, 11, 17, 12);
    const ha = (s: number, method = "oauth") => [{ method, timestamp: agora / 1000 - s }];
    expect(entrouComGoogleAgora(ha(9 * 60), agora)).toBe(true);
    expect(entrouComGoogleAgora(ha(11 * 60), agora)).toBe(false);
    expect(entrouComGoogleAgora(ha(-3600), agora)).toBe(false);
    expect(entrouComGoogleAgora(ha(10, "token_refresh"), agora)).toBe(false);
    for (const lixo of [undefined, null, "oauth", ["oauth"], [null], [{}]]) expect(entrouComGoogleAgora(lixo, agora)).toBe(false);
  });
});

describe("cookies e CSP", () => {
  it("o JavaScript da página não lê a sessão", () => {
    expect(opcoesDosCookiesDeSessao).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
  });

  it("a CSP só libera o próprio site e o captcha, e eval só em desenvolvimento", () => {
    const csp = montarCsp({ desenvolvimento: false });
    expect(csp).toContain("script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com;");
    expect(csp).toContain("connect-src 'self';");
    expect(csp).not.toContain("unsafe-eval");
    expect(montarCsp({ desenvolvimento: true })).toContain("'unsafe-eval'");
  });
});
