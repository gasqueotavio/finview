import "server-only";
import { createClient } from "@/shared/db/server";
import { obterSegundoFator } from "./segundo-fator";

export type AcessoAdmin = {
  /** Endereço do painel (FINVIEW_URL_ADMIN); null se não estiver configurado. */
  url: string | null;
  /** O painel exige a verificação em duas etapas. */
  duasEtapas: boolean;
};

function urlDoPainel() {
  const url = process.env.FINVIEW_URL_ADMIN?.trim();
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.hostname === "localhost" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Para Minha conta: null para quem não é administrador (a seção nem aparece). */
export async function obterAcessoAdmin(): Promise<AcessoAdmin | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sou_administrador");
  if (error || !data) return null;
  const { ativo } = await obterSegundoFator();
  return { url: urlDoPainel(), duasEtapas: ativo };
}
