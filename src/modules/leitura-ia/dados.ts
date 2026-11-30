import "server-only";
import { getUsuario } from "@/shared/sessao";
import { createClient } from "@/shared/db/server";

/** O usuário já aceitou enviar documentos ao Google Gemini para leitura? */
export async function consentiuLeituraIA(): Promise<boolean> {
  await getUsuario();
  const supabase = await createClient();
  const { data, error } = await supabase.from("ia_consentimentos").select("aceito_em").maybeSingle();
  if (error) throw error;
  return data !== null;
}
