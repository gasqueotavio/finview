"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getUsuario } from "@/shared/sessao";
import { createClient } from "@/shared/db/server";
import { apagarArquivosPendentes } from "@/modules/lancamentos/server";
import { moedaValida } from "@/shared/moeda";
import { confirmarIdentidade } from "./identidade";
import { COOKIE_EXPORTACAO, criarLiberacao, opcoesDaLiberacao } from "./liberacao";
import { CAMPO_VERSAO_VISTA, VERSAO_POLITICA } from "./politica";
import { gravarPerfil } from "./perfil";

export type EstadoExclusao = { mensagem?: string };

const CONFIRMACAO = "EXCLUIR";

/** LGPD, art. 18, VI: apaga a conta e, em cascata, todos os dados do usuário. */
export async function excluirConta(_prev: EstadoExclusao, formData: FormData): Promise<EstadoExclusao> {
  if (String(formData.get("confirmacao") ?? "").trim().toUpperCase() !== CONFIRMACAO) {
    return { mensagem: `Digite ${CONFIRMACAO} para confirmar.` };
  }

  const identidade = await confirmarIdentidade(formData);
  if ("mensagem" in identidade) return { mensagem: identidade.mensagem };

  // Com a sessão que acabou de entrar: o banco também exige login recente (migration 26).
  const { error } = await identidade.supabase.rpc("excluir_minha_conta");
  if (error) {
    await identidade.encerrar();
    return { mensagem: "Não foi possível excluir a conta. Tente novamente." };
  }

  // Os comprovantes saíram em cascata do banco; os arquivos cifrados saem do Storage agora.
  after(() => apagarArquivosPendentes(5000));

  // O usuário já não existe; só limpa os cookies de sessão deste navegador.
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?conta=excluida");
}

export type EstadoExportacao = { mensagem?: string; liberado?: boolean };

/** Confere a identidade e libera o download dos dados (GET /conta/exportar) por 2 minutos. */
export async function liberarExportacao(_prev: EstadoExportacao, formData: FormData): Promise<EstadoExportacao> {
  const identidade = await confirmarIdentidade(formData);
  if ("mensagem" in identidade) return { mensagem: identidade.mensagem };
  await identidade.encerrar();
  (await cookies()).set(COOKIE_EXPORTACAO, criarLiberacao(identidade.userId), opcoesDaLiberacao);
  return { liberado: true };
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

/** Troca a moeda em que os valores aparecem (Minha conta). Os valores não são convertidos. */
export async function salvarMoeda(moeda: string): Promise<{ ok: boolean; mensagem?: string }> {
  const usuario = await getUsuario();
  if (!moedaValida(moeda)) return { ok: false, mensagem: "Escolha uma moeda da lista." };
  const supabase = await createClient();
  if (!(await gravarPerfil(supabase, usuario.id, { moeda }))) return { ok: false, mensagem: "Não foi possível salvar a moeda." };
  refresh();
  return { ok: true };
}
