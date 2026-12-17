import { createHash, randomBytes } from "node:crypto";

// Códigos da verificação em duas etapas: o de 6 dígitos (app autenticador) e o de recuperação.

/** Os 6 dígitos, aceitando espaços ("123 456"), ou null se não for um código. */
export function digitosDoCodigo(texto: unknown): string | null {
  if (typeof texto !== "string") return null;
  const digitos = texto.replace(/[\s-]/g, "");
  return /^\d{6}$/.test(digitos) ? digitos : null;
}

// Sem I, L, O e U: não se confundem com 1 e 0 ao copiar do papel.
const ALFABETO = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const TAMANHO = 16;

/** 16 caracteres aleatórios (80 bits), em blocos de 4: "K4M9-X7QP-2AB8-HT3Z". */
export function gerarCodigoDeRecuperacao(): string {
  // 256 é múltiplo de 32: o resto da divisão não favorece nenhum caractere.
  const letras = [...randomBytes(TAMANHO)].map((b) => ALFABETO[b % ALFABETO.length]).join("");
  return letras.match(/.{4}/g)!.join("-");
}

/** Hash para guardar ou comparar, ou null se não tem cara de código. Ignora hífens, espaços e caixa. */
export function hashDoCodigoDeRecuperacao(texto: unknown): string | null {
  if (typeof texto !== "string") return null;
  const limpo = texto.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  if (limpo.length !== TAMANHO || [...limpo].some((c) => !ALFABETO.includes(c))) return null;
  return createHash("sha256").update(limpo).digest("hex");
}
