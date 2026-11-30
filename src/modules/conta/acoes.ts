"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { getUsuario } from "@/shared/sessao";
import { createClient } from "@/shared/db/server";
import { apagarArquivosPendentes } from "@/modules/lancamentos/server";
import { CAMPO_VERSAO_VISTA, VERSAO_POLITICA } from "./politica";

export type EstadoExclusao = { mensagem?: string };

const CONFIRMACAO = "EXCLUIR";

/** LGPD, art. 18, VI: apaga a conta e, em cascata, todos os dados do usuário. */
export async function excluirConta(_prev: EstadoExclusao, formData: FormData): Promise<EstadoExclusao> {
  await getUsuario();
  if (String(formData.get("confirmacao") ?? "").trim().toUpperCase() !== CONFIRMACAO) {
    return { mensagem: `Digite ${CONFIRMACAO} para confirmar.` };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("excluir_minha_conta");
  if (error) return { mensagem: "Não foi possível excluir a conta. Tente novamente." };

  // Os comprovantes saíram em cascata do banco; os arquivos cifrados saem do Storage agora.
  after(() => apagarArquivosPendentes(5000));

  // O usuário já não existe; só limpa os cookies de sessão deste navegador.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?conta=excluida");
}

/** Fecha o aviso da Política nova: guarda a versão vista na conta (vale em todos os aparelhos). */
export async function marcarPoliticaVista(): Promise<{ ok: boolean }> {
  await getUsuario();
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ data: { [CAMPO_VERSAO_VISTA]: VERSAO_POLITICA } });
  if (error) return { ok: false };
  // Renova o token para o JWT já trazer a marca (senão o aviso voltaria até a próxima renovação).
  await supabase.auth.refreshSession();
  return { ok: true };
}
