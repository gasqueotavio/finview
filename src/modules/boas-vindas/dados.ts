import "server-only";
import { createClient } from "@/shared/db/server";

/** Primeiro nome para a saudação (vem do Google; no cadastro por e-mail não há nome). */
export async function primeiroNome(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const meta = data?.claims?.user_metadata as Record<string, unknown> | undefined;
  const nome = [meta?.given_name, meta?.full_name, meta?.name].find((n): n is string => typeof n === "string" && n.trim() !== "");
  return nome ? nome.trim().split(/\s+/)[0].slice(0, 40) : null;
}
