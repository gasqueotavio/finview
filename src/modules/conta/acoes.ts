"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { getUsuario } from "@/shared/sessao";
import { createClient } from "@/shared/db/server";
import { apagarArquivosPendentes } from "@/modules/lancamentos/server";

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
