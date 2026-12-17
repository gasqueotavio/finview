import "server-only";
import type { criarCliente } from "./supabase";

export type EventoPainel = "painel_entrou" | "painel_codigo_falhou" | "painel_recusado";

/**
 * Registra uma entrada no painel no registro de segurança do FinView (função registrar_evento_painel,
 * migration 31: só sobre a própria conta). Nunca derruba o login: se falhar, fica só no log.
 */
export async function registrarNoPainel(supabase: Awaited<ReturnType<typeof criarCliente>>, tipo: EventoPainel) {
  try {
    const { error } = await supabase.rpc("registrar_evento_painel", { p_tipo: tipo });
    if (error) console.error("registro do painel falhou", tipo, error.message);
  } catch (e) {
    console.error("registro do painel falhou", tipo, e);
  }
}
