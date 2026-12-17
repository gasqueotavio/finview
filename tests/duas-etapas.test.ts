import { beforeEach, describe, expect, it, vi } from "vitest";
import { digitosDoCodigo, gerarCodigoDeRecuperacao, hashDoCodigoDeRecuperacao } from "@/modules/conta/codigos";

const DONO = "11111111-1111-1111-1111-111111111111";
const FATOR = "33333333-3333-4333-8333-333333333333";
const fator = (status: string) => ({ id: FATOR, factor_type: "totp", status });

const principal = {
  getClaims: vi.fn(),
  getUser: vi.fn(),
  signOut: vi.fn(),
  refreshSession: vi.fn(),
  mfa: { enroll: vi.fn(), unenroll: vi.fn(), challengeAndVerify: vi.fn() },
};
const avulso = { signInWithPassword: vi.fn(), signOut: vi.fn(), mfa: { challengeAndVerify: vi.fn() } };
const rpcAvulso = vi.fn();
const upsert = vi.fn();
const apagar = vi.fn();

vi.mock("@/shared/db/server", () => ({
  createClient: async () => ({ auth: principal, from: () => ({ upsert, delete: () => ({ eq: apagar }) }) }),
}));
vi.mock("@/shared/db/publico", () => ({ createPublicClient: () => ({ auth: avulso, rpc: rpcAvulso }) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: vi.fn() }) }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/modules/lancamentos/server", () => ({ apagarArquivosPendentes: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (destino: string) => {
    throw new Error(`redirect:${destino}`);
  },
}));

const { concluirDuasEtapas, desativarDuasEtapas, excluirConta, iniciarDuasEtapas } = await import("@/modules/conta/acoes");

const formulario = (campos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
};
const errado = { error: { code: "mfa_verification_failed" } };

beforeEach(() => {
  vi.resetAllMocks();
  principal.getClaims.mockResolvedValue({
    data: { claims: { sub: DONO, email: "ana@exemplo.com", app_metadata: { providers: ["email"] }, amr: [] } },
    error: null,
  });
  principal.getUser.mockResolvedValue({ data: { user: { id: DONO, factors: [] } }, error: null });
  principal.mfa.enroll.mockResolvedValue({ data: { id: FATOR, totp: { qr_code: "data:x", secret: "ABC" } }, error: null });
  principal.mfa.unenroll.mockResolvedValue({ error: null });
  principal.mfa.challengeAndVerify.mockResolvedValue({ error: null });
  avulso.signInWithPassword.mockResolvedValue({ data: { user: { id: DONO, factors: [] } }, error: null });
  avulso.mfa.challengeAndVerify.mockResolvedValue({ error: null });
  rpcAvulso.mockResolvedValue({ error: null });
  upsert.mockResolvedValue({ error: null });
  apagar.mockResolvedValue({ error: null });
});

describe("códigos", () => {
  it("aceita os 6 dígitos com espaço e recusa o resto", () => {
    expect(digitosDoCodigo("123 456")).toBe("123456");
    for (const ruim of ["12345", "1234567", "12345a", "", null, undefined]) expect(digitosDoCodigo(ruim)).toBeNull();
  });

  it("o código de recuperação é aleatório e tolera como a pessoa digita", () => {
    const codigo = gerarCodigoDeRecuperacao();
    expect(codigo).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){3}[0-9A-HJKMNP-TV-Z]{4}$/);
    expect(gerarCodigoDeRecuperacao()).not.toBe(codigo);
    expect(hashDoCodigoDeRecuperacao(` ${codigo.toLowerCase().replaceAll("-", " ")} `)).toBe(hashDoCodigoDeRecuperacao(codigo));
    expect(hashDoCodigoDeRecuperacao("OIL0-0000-0000-0000")).toBe(hashDoCodigoDeRecuperacao("0110-0000-0000-0000"));
    for (const ruim of ["", "ABCD", "UUUU-UUUU-UUUU-UUUU", null]) expect(hashDoCodigoDeRecuperacao(ruim)).toBeNull();
  });
});

describe("ativar", () => {
  it("exige a senha antes de mostrar o QR code", async () => {
    avulso.signInWithPassword.mockResolvedValue({ data: { user: null }, error: { code: "invalid_credentials" } });
    expect(await iniciarDuasEtapas({}, formulario({ senha: "errada" }))).toEqual({ mensagem: "Senha incorreta." });
    expect(principal.mfa.enroll).not.toHaveBeenCalled();
  });

  it("descarta a tentativa inacabada e devolve o QR code", async () => {
    principal.getUser.mockResolvedValue({ data: { user: { id: DONO, factors: [fator("unverified")] } }, error: null });
    expect(await iniciarDuasEtapas({}, formulario({ senha: "certa" }))).toEqual({ fator: { id: FATOR, qr: "data:x", segredo: "ABC" } });
    expect(principal.mfa.unenroll).toHaveBeenCalledWith({ factorId: FATOR });
  });

  it("código certo: guarda só o hash da recuperação e desconecta os outros aparelhos", async () => {
    const r = await concluirDuasEtapas({}, formulario({ fatorId: FATOR, codigo: "123456" }));
    expect(r.concluido).toBe(true);
    const [linha] = upsert.mock.calls[0];
    expect(linha.hash).toBe(hashDoCodigoDeRecuperacao(r.codigo));
    expect(JSON.stringify(linha)).not.toContain(r.codigo);
    expect(principal.signOut).toHaveBeenCalledWith({ scope: "others" });
  });

  it("código errado: não ativa", async () => {
    principal.mfa.challengeAndVerify.mockResolvedValue(errado);
    expect((await concluirDuasEtapas({}, formulario({ fatorId: FATOR, codigo: "000000" }))).mensagem).toContain("Código incorreto");
    expect(upsert).not.toHaveBeenCalled();
  });

  it("se o código de recuperação não for gravado, avisa em vez de mostrar um que não vale", async () => {
    upsert.mockResolvedValue({ error: { message: "x" } });
    expect(await concluirDuasEtapas({}, formulario({ fatorId: FATOR, codigo: "123456" }))).toEqual({ concluido: true, codigo: undefined });
  });
});

describe("com a verificação ativa", () => {
  beforeEach(() => {
    avulso.signInWithPassword.mockResolvedValue({ data: { user: { id: DONO, factors: [fator("verified")] } }, error: null });
    principal.getUser.mockResolvedValue({ data: { user: { id: DONO, factors: [fator("verified")] } }, error: null });
  });

  it("excluir a conta pede também o código", async () => {
    expect((await excluirConta({}, formulario({ confirmacao: "EXCLUIR", senha: "certa" }))).mensagem).toContain("6 números");
    avulso.mfa.challengeAndVerify.mockResolvedValue(errado);
    expect((await excluirConta({}, formulario({ confirmacao: "EXCLUIR", senha: "certa", codigo: "000000" }))).mensagem).toContain("Código incorreto");
    expect(rpcAvulso).not.toHaveBeenCalled();
    expect(avulso.signOut).toHaveBeenCalledTimes(2);

    avulso.mfa.challengeAndVerify.mockResolvedValue({ error: null });
    await expect(excluirConta({}, formulario({ confirmacao: "EXCLUIR", senha: "certa", codigo: "123456" }))).rejects.toThrow("redirect:");
    expect(rpcAvulso).toHaveBeenCalledWith("excluir_minha_conta");
  });

  it("desativar pede senha e código, remove o fator e apaga o código de recuperação", async () => {
    expect((await desativarDuasEtapas({}, formulario({ senha: "certa" }))).mensagem).toContain("6 números");
    expect(principal.mfa.unenroll).not.toHaveBeenCalled();
    expect(await desativarDuasEtapas({}, formulario({ senha: "certa", codigo: "123456" }))).toEqual({ concluido: true });
    expect(principal.mfa.unenroll).toHaveBeenCalledWith({ factorId: FATOR });
    expect(apagar).toHaveBeenCalledWith("user_id", DONO);
  });
});
