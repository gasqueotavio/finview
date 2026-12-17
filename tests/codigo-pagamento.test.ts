import { describe, expect, it } from "vitest";
import { digitosConferem } from "@/modules/lancamentos/codigo-pagamento";
import { codigoPagamentoSchema } from "@/modules/lancamentos/validacoes";

// Exemplos públicos (não gerados pelo próprio algoritmo): linha do Banco do Brasil usada em
// documentações, conta de consumo, e o Pix do manual do BR Code do Banco Central.
const BOLETO = "00190500954014481606906809350314337370000000100";
const BARRAS = "00193373700000001000500940144816060680935031"; // o mesmo boleto em código de barras
const ARRECADACAO = "836200000005667800481000180975657313001589636081";
const PIX =
  "00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D";

/** Troca um dígito por outro (o erro de digitação mais comum). */
const trocar = (codigo: string, posicao: number) =>
  codigo.slice(0, posicao) + ((Number(codigo[posicao]) + 1) % 10) + codigo.slice(posicao + 1);

describe("dígitos verificadores", () => {
  it("aceita boleto, código de barras, conta de consumo e Pix válidos", () => {
    expect(digitosConferem(BOLETO)).toBe(true);
    expect(digitosConferem(BARRAS)).toBe(true);
    expect(digitosConferem(ARRECADACAO)).toBe(true);
    expect(digitosConferem(PIX)).toBe(true);
  });

  it("recusa qualquer dígito trocado na linha do boleto", () => {
    for (let i = 0; i < BOLETO.length; i++) expect(digitosConferem(trocar(BOLETO, i)), `posição ${i}`).toBe(false);
  });

  it("recusa dígito trocado na conta de consumo e no código de barras", () => {
    // O 1º dígito (8) é o que marca a arrecadação: trocado, o código deixa de ser conferível.
    for (let i = 1; i < ARRECADACAO.length; i++) expect(digitosConferem(trocar(ARRECADACAO, i)), `posição ${i}`).toBe(false);
    for (let i = 0; i < BARRAS.length; i++) expect(digitosConferem(trocar(BARRAS, i)), `posição ${i}`).toBe(false);
  });

  it("recusa Pix alterado ou sem o CRC", () => {
    expect(digitosConferem(PIX.replace("Fulano", "Fulana"))).toBe(false);
    expect(digitosConferem(PIX.slice(0, -8))).toBe(false);
  });

  it("aceita o CRC em minúsculas e nomes com acento", () => {
    expect(digitosConferem(PIX.slice(0, -4) + "1d3d")).toBe(true);
    const comAcento = PIX.slice(0, -4).replace("Fulano de Tal", "José da Silva");
    const crc = (texto: string) => {
      let c = 0xffff;
      for (const b of new TextEncoder().encode(texto)) {
        c ^= b << 8;
        for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
      }
      return c.toString(16).toUpperCase().padStart(4, "0");
    };
    expect(digitosConferem(comAcento + crc(comAcento))).toBe(true);
  });

  it("não recusa o que não sabe conferir (arrecadação com 3º dígito fora do padrão)", () => {
    expect(digitosConferem("8" + "1" + "5" + "0".repeat(45))).toBe(true);
  });
});

describe("no formulário", () => {
  const id = "00000000-0000-4000-8000-000000000001";

  it("aceita a linha com pontos e espaços e guarda só os números", () => {
    const r = codigoPagamentoSchema.safeParse({ id, codigo: "00190.50095 40144.816069 06809.350314 3 37370000000100" });
    expect(r.success && r.data.codigo).toBe(BOLETO);
  });

  it("explica quando os dígitos não conferem", () => {
    const r = codigoPagamentoSchema.safeParse({ id, codigo: trocar(BOLETO, 12) });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message)).toEqual([
      "Os dígitos do código não conferem. Copie de novo ou confira se algum número foi digitado errado",
    ]);
  });

  it("formato errado continua com a mensagem de formato, sem a dos dígitos", () => {
    const r = codigoPagamentoSchema.safeParse({ id, codigo: "123" });
    expect(r.error?.issues).toHaveLength(1);
    expect(r.error?.issues[0].message).toMatch(/^Cole a linha digitável/);
  });

  it("código vazio continua opcional", () => {
    expect(codigoPagamentoSchema.safeParse({ id, codigo: "" }).success).toBe(true);
  });
});
