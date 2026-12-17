import "server-only";
import { criarMarca, marcaValida } from "@/shared/marca-assinada";

// Depois de confirmar a identidade, o download dos dados (GET /conta/exportar) fica liberado por
// pouco tempo, só para esta conta e este navegador.

export const COOKIE_EXPORTACAO = "finview_exportar";
export const DURACAO_EXPORTACAO_S = 2 * 60;

export const criarLiberacao = (userId: string, agora = Date.now()) => criarMarca("exportar-dados", userId, DURACAO_EXPORTACAO_S, agora);

export const liberacaoValida = (valor: string | undefined, userId: string, agora = Date.now()) =>
  marcaValida("exportar-dados", valor, userId, agora);

export const opcoesDaLiberacao = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/conta/exportar",
  maxAge: DURACAO_EXPORTACAO_S,
};
