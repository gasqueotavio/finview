import "server-only";
import { after } from "next/server";
import { createClient } from "@/shared/db/server";
import { CAMPO_VERSAO_VISTA, VERSAO_POLITICA, precisaAvisoPolitica } from "./politica";

/**
 * Se a pessoa deve ver o aviso da Política nova.
 * O caso comum (já viu) sai pelo JWT, sem consulta. Só quem ainda não tem a marca
 * custa um getUser(), para saber quando a conta foi criada.
 */
export async function deveAvisarPolitica(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const vista = data?.claims?.user_metadata?.[CAMPO_VERSAO_VISTA];
  if (!data?.claims || vista === VERSAO_POLITICA) return false;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  if (precisaAvisoPolitica(vista, user.created_at)) return true;

  // Conta nova (já aceitou esta versão no cadastro): marca para não consultar de novo.
  // Depois da resposta; se falhar, só repete a checagem na próxima página.
  after(async () => {
    try {
      await supabase.auth.updateUser({ data: { [CAMPO_VERSAO_VISTA]: VERSAO_POLITICA } });
    } catch {
      // Ignora: é só uma otimização.
    }
  });
  return false;
}
