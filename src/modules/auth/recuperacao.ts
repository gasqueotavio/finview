import "server-only";
import { createHmac, hkdfSync, timingSafeEqual } from "node:crypto";

// Marca da sessão que veio de um link de "Esqueci minha senha". Só com ela dá para trocar a
// senha em /redefinir-senha: sem isso, qualquer sessão aberta (computador emprestado, cookie
// roubado) trocaria a senha sem saber a atual e derrubaria o dono dos outros aparelhos.
//
// Valor: "<expira em ms>.<HMAC(user_id.expira)>", assinado com uma chave derivada da chave
// mestra do app. Presa ao usuário e com prazo: um cookie inventado ou de outra conta não vale.

export const COOKIE_RECUPERACAO = "finview_recuperacao";
export const DURACAO_RECUPERACAO_S = 30 * 60;

function chave() {
  const raw = process.env.FINVIEW_ENCRYPTION_KEY;
  if (!raw) throw new Error("FINVIEW_ENCRYPTION_KEY não configurada");
  return Buffer.from(hkdfSync("sha256", Buffer.from(raw, "base64"), "", "finview:recuperacao-de-senha", 32));
}

const assinar = (userId: string, expira: number) => createHmac("sha256", chave()).update(`${userId}.${expira}`).digest("base64url");

export function criarMarcaDeRecuperacao(userId: string, agora = Date.now()) {
  const expira = agora + DURACAO_RECUPERACAO_S * 1000;
  return `${expira}.${assinar(userId, expira)}`;
}

export function marcaDeRecuperacaoValida(valor: string | undefined, userId: string, agora = Date.now()) {
  if (!valor) return false;
  const [expiraTexto, assinatura] = valor.split(".");
  const expira = Number(expiraTexto);
  if (!Number.isFinite(expira) || expira <= agora || !assinatura) return false;
  const esperada = Buffer.from(assinar(userId, expira));
  const recebida = Buffer.from(assinatura);
  return recebida.length === esperada.length && timingSafeEqual(recebida, esperada);
}

export const opcoesDoCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: DURACAO_RECUPERACAO_S,
};
