import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { criarMarcaDeRecuperacao, marcaDeRecuperacaoValida, DURACAO_RECUPERACAO_S } from "@/modules/auth/server";
import { mesmaOrigem } from "@/shared/origem";

const DONO = "11111111-1111-1111-1111-111111111111";
const OUTRO = "22222222-2222-2222-2222-222222222222";

beforeAll(() => {
  process.env.FINVIEW_ENCRYPTION_KEY ??= randomBytes(32).toString("base64");
});

describe("marca de recuperação de senha", () => {
  const agora = Date.UTC(2026, 11, 1, 12);

  it("vale para quem pediu, dentro do prazo", () => {
    const marca = criarMarcaDeRecuperacao(DONO, agora);
    expect(marcaDeRecuperacaoValida(marca, DONO, agora + 60_000)).toBe(true);
  });

  it("não vale depois de 30 minutos", () => {
    const marca = criarMarcaDeRecuperacao(DONO, agora);
    expect(marcaDeRecuperacaoValida(marca, DONO, agora + DURACAO_RECUPERACAO_S * 1000 + 1)).toBe(false);
  });

  it("não vale para outra conta (marca copiada de outra sessão)", () => {
    expect(marcaDeRecuperacaoValida(criarMarcaDeRecuperacao(OUTRO, agora), DONO, agora)).toBe(false);
  });

  it("não aceita marca inventada, adulterada ou com o prazo esticado", () => {
    const marca = criarMarcaDeRecuperacao(DONO, agora);
    const [expira, assinatura] = marca.split(".");
    expect(marcaDeRecuperacaoValida(`${Number(expira) + 3_600_000}.${assinatura}`, DONO, agora)).toBe(false);
    expect(marcaDeRecuperacaoValida(`${expira}.${assinatura.slice(0, -2)}xx`, DONO, agora)).toBe(false);
    for (const lixo of [undefined, "", "1", "abc.def", `${agora + 60_000}`, "9999999999999.x"]) {
      expect(marcaDeRecuperacaoValida(lixo, DONO, agora)).toBe(false);
    }
  });
});

describe("mesmaOrigem", () => {
  const host = "finview.exemplo.com";
  const com = (h: Record<string, string>) => new Headers(h);

  it("aceita o formulário do próprio site", () => {
    expect(mesmaOrigem(com({ "sec-fetch-site": "same-origin" }), host)).toBe(true);
    expect(mesmaOrigem(com({ origin: "https://finview.exemplo.com" }), host)).toBe(true);
  });

  it("recusa outro site, mesmo que ele mande Origin igual junto de Sec-Fetch-Site", () => {
    expect(mesmaOrigem(com({ "sec-fetch-site": "cross-site" }), host)).toBe(false);
    expect(mesmaOrigem(com({ "sec-fetch-site": "cross-site", origin: "https://finview.exemplo.com" }), host)).toBe(false);
    expect(mesmaOrigem(com({ origin: "https://atacante.exemplo" }), host)).toBe(false);
  });

  it("recusa pedido sem nenhum dos dois cabeçalhos ou com Origin inválido", () => {
    expect(mesmaOrigem(com({}), host)).toBe(false);
    expect(mesmaOrigem(com({ origin: "null" }), host)).toBe(false);
  });
});
