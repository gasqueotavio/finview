import "server-only";
import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto";

// Marca guardada em cookie para provar que a pessoa acabou de fazer algo (abriu o link de
// recuperação, confirmou a senha). Valor: "<expira em ms>.<HMAC(user_id.expira)>", assinado com
// uma chave derivada da chave mestra, uma por finalidade. Presa ao usuário e com prazo: um cookie
// inventado, de outra conta ou de outra finalidade não vale.

export type Finalidade = "recuperacao-de-senha" | "exportar-dados";

function chave(finalidade: Finalidade) {
  const raw = process.env.FINVIEW_ENCRYPTION_KEY;
  if (!raw) throw new Error("FINVIEW_ENCRYPTION_KEY não configurada");
  return Buffer.from(hkdfSync("sha256", Buffer.from(raw, "base64"), "", `finview:${finalidade}`, 32));
}

const assinar = (finalidade: Finalidade, userId: string, expira: number) =>
  createHmac("sha256", chave(finalidade)).update(`${userId}.${expira}`).digest("base64url");

export function criarMarca(finalidade: Finalidade, userId: string, duracaoS: number, agora = Date.now()) {
  const expira = agora + duracaoS * 1000;
  return `${expira}.${assinar(finalidade, userId, expira)}`;
}

export function marcaValida(finalidade: Finalidade, valor: string | undefined, userId: string, agora = Date.now()) {
  if (!valor) return false;
  const [expiraTexto, assinatura] = valor.split(".");
  const expira = Number(expiraTexto);
  if (!Number.isFinite(expira) || expira <= agora || !assinatura) return false;
  const esperada = Buffer.from(assinar(finalidade, userId, expira));
  const recebida = Buffer.from(assinatura);
  return recebida.length === esperada.length && timingSafeEqual(recebida, esperada);
}
