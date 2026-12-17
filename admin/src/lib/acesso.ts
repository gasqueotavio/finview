import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { criarCliente } from "./supabase";

/** Depois deste tempo desde o código do app autenticador, entra de novo. */
export const HORAS_DE_SESSAO = 8;

type Amr = { method?: string; timestamp?: number }[];

/** Hora (em segundos) em que esta sessão digitou o código do app autenticador. */
export function horaDoCodigo(amr: unknown): number | null {
  if (!Array.isArray(amr)) return null;
  const horas = (amr as Amr).filter((e) => e?.method === "totp" && typeof e.timestamp === "number").map((e) => e.timestamp!);
  return horas.length ? Math.max(...horas) : null;
}

/**
 * Em toda página do painel: só segue quem entrou, digitou o código há menos de
 * HORAS_DE_SESSAO e está na lista de administradores. Devolve o cliente e o e-mail.
 * Cada página chama (o layout não roda de novo ao navegar entre páginas).
 */
export const exigirAdmin = cache(async () => {
  const supabase = await criarCliente();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/entrar");
  if (claims.aal !== "aal2") redirect("/entrar/codigo");

  const codigo = horaDoCodigo(claims.amr);
  if (!codigo || Date.now() / 1000 - codigo > HORAS_DE_SESSAO * 3600) redirect("/entrar?motivo=expirou");

  const { data: ok, error } = await supabase.rpc("admin_ok");
  if (error || !ok) redirect("/entrar?motivo=sem-acesso");
  return { supabase, email: typeof claims.email === "string" ? claims.email : "" };
});
