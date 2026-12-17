import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { cifrarBytes, decifrarBytes } from "@/shared/crypto";
import { limparNomeArquivo, validarArquivo } from "@/shared/arquivo";
import { codigoPagamentoSchema } from "@/modules/lancamentos/validacoes";

const USUARIO = "11111111-1111-1111-1111-111111111111";
const OUTRO = "22222222-2222-2222-2222-222222222222";
const ID = "3f0c1e9a-1b2c-4d5e-8f90-123456789abc";

beforeAll(() => {
  process.env.FINVIEW_ENCRYPTION_KEY ??= randomBytes(32).toString("base64");
});

describe("cifragem de arquivos", () => {
  const pdf = new Uint8Array([...Buffer.from("%PDF-1.7\n"), ...randomBytes(2000)]);

  it("volta ao original e não deixa o conteúdo legível", () => {
    const cifrado = cifrarBytes(pdf, USUARIO);
    expect(cifrado.includes(Buffer.from("%PDF"))).toBe(false);
    expect(cifrado.length).toBe(pdf.length + 29);
    expect(Buffer.compare(decifrarBytes(cifrado, USUARIO), Buffer.from(pdf))).toBe(0);
  });

  it("cada cifragem sai diferente (IV aleatório)", () => {
    expect(cifrarBytes(pdf, USUARIO).equals(cifrarBytes(pdf, USUARIO))).toBe(false);
  });

  it("não decifra com a chave de outra pessoa nem se o arquivo for alterado", () => {
    const cifrado = cifrarBytes(pdf, USUARIO);
    expect(() => decifrarBytes(cifrado, OUTRO)).toThrow();
    const adulterado = Buffer.from(cifrado);
    adulterado[adulterado.length - 1] ^= 1;
    expect(() => decifrarBytes(adulterado, USUARIO)).toThrow();
  });

  it("recusa formato desconhecido", () => {
    expect(() => decifrarBytes(new Uint8Array([2, ...randomBytes(40)]), USUARIO)).toThrow(/formato inválido/);
    expect(() => decifrarBytes(new Uint8Array([1, 2, 3]), USUARIO)).toThrow(/formato inválido/);
  });
});

describe("validarArquivo", () => {
  it("usa o limite informado e diz o tamanho na mensagem", () => {
    const grande = new Uint8Array(4 * 1024 * 1024 + 1);
    grande.set(Buffer.from("%PDF-"));
    expect(validarArquivo(grande, 4 * 1024 * 1024)).toEqual({ ok: false, mensagem: expect.stringContaining("4 MB") });
    expect(validarArquivo(grande, 5 * 1024 * 1024)).toEqual({ ok: true, tipo: "application/pdf" });
  });
});

describe("limparNomeArquivo", () => {
  it("tira barras e caracteres de controle e dá um nome quando vem vazio", () => {
    expect(limparNomeArquivo("../../etc/passwd", "application/pdf")).toBe("....etcpasswd");
    expect(limparNomeArquivo("boleto\u0000\n.pdf", "application/pdf")).toBe("boleto.pdf");
    expect(limparNomeArquivo("   ", "image/jpeg")).toBe("arquivo.jpg");
    expect(limparNomeArquivo("a".repeat(300), "image/png")).toHaveLength(120);
  });
});

describe("código para pagamento", () => {
  const ler = (codigo: string) => codigoPagamentoSchema.safeParse({ id: ID, codigo });
  // Códigos válidos (os dígitos verificadores são conferidos; ver codigo-pagamento.test.ts).
  const LINHA = "00190.50095 40144.816069 06809.350314 3 37370000000100";

  it("linha digitável vira só números", () => {
    expect(ler(LINHA).data?.codigo).toBe(LINHA.replace(/\D/g, ""));
    expect(ler(LINHA).data?.codigo).toHaveLength(47);
  });

  it("aceita contas de consumo (48) e código de barras (44)", () => {
    expect(ler("836200000005667800481000180975657313001589636081").success).toBe(true);
    expect(ler("00193373700000001000500940144816060680935031").success).toBe(true);
  });

  it("aceita Pix copia e cola como veio", () => {
    const pix = "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D";
    expect(ler(pix).data?.codigo).toBe(pix);
  });

  it("vazio remove; recusa número com tamanho errado e texto qualquer", () => {
    expect(ler("").data?.codigo).toBeUndefined();
    expect(ler("12345").success).toBe(false);
    expect(ler("pagar na lotérica").success).toBe(false);
    expect(ler("0002" + "x".repeat(600)).success).toBe(false);
  });
});
