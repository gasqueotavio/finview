import "server-only";
import { criarMarca, marcaValida } from "@/shared/marca-assinada";

// Marca da sessão que veio de um link de "Esqueci minha senha". Só com ela dá para trocar a
// senha em /redefinir-senha: sem isso, qualquer sessão aberta (computador emprestado, cookie
// roubado) trocaria a senha sem saber a atual e derrubaria o dono dos outros aparelhos.

export const COOKIE_RECUPERACAO = "finview_recuperacao";
export const DURACAO_RECUPERACAO_S = 30 * 60;

export const criarMarcaDeRecuperacao = (userId: string, agora = Date.now()) =>
  criarMarca("recuperacao-de-senha", userId, DURACAO_RECUPERACAO_S, agora);

export const marcaDeRecuperacaoValida = (valor: string | undefined, userId: string, agora = Date.now()) =>
  marcaValida("recuperacao-de-senha", valor, userId, agora);

export const opcoesDoCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: DURACAO_RECUPERACAO_S,
};

// Quem entra só com Google não tem senha para digitar: para excluir a conta ou baixar os dados,
// entra de novo com o Google. Este cookie diz ao /auth/callback para voltar a Minha conta.
export const COOKIE_VOLTA_CONTA = "finview_volta_conta";
export const opcoesDoCookieDeVolta = { ...opcoesDoCookie, maxAge: 10 * 60 };
