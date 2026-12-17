"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { getUsuario } from "@/shared/sessao";
import { createClient } from "@/shared/db/server";
import { apagarArquivosPendentes } from "@/modules/lancamentos/server";
import { registrarEventoSeguranca } from "@/modules/monitoramento/server";
import { moedaValida } from "@/shared/moeda";
import { confirmarIdentidade } from "./identidade";
import { COOKIE_EXPORTACAO, criarLiberacao, opcoesDaLiberacao } from "./liberacao";
import { digitosDoCodigo } from "./codigos";
import { conferirCodigo, fatorAtivo, trocarCodigoDeRecuperacao } from "./segundo-fator";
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

  // A conta já não existe: o evento fica sem dono.
  await registrarEventoSeguranca("conta_excluida", null);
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
  await registrarEventoSeguranca("dados_exportados", { userId: identidade.userId });
  return { liberado: true };
}

export type EstadoAtivacao = { mensagem?: string; fator?: { id: string; qr: string; segredo: string } };
export type EstadoCodigo = {
  mensagem?: string;
  concluido?: boolean;
  /** Código de recuperação recém-criado: só existe nesta resposta. */
  codigo?: string;
};

/**
 * Verificação em duas etapas, passo 1: confirma a identidade e devolve o QR code. Sem confirmar,
 * quem pegasse uma sessão aberta ligaria a verificação no próprio celular e trancaria o dono fora.
 */
export async function iniciarDuasEtapas(_prev: EstadoAtivacao, formData: FormData): Promise<EstadoAtivacao> {
  const identidade = await confirmarIdentidade(formData);
  if ("mensagem" in identidade) return { mensagem: identidade.mensagem };
  await identidade.encerrar();

  const falha = { mensagem: "Não foi possível começar a ativação. Tente de novo." };
  const supabase = await createClient();
  const { data, error: erroUsuario } = await supabase.auth.getUser();
  if (erroUsuario) return falha;
  if (fatorAtivo(data.user)) return { mensagem: "A verificação em duas etapas já está ativa." };

  // Tentativas que não chegaram ao fim ficam guardadas no Supabase e impediriam uma nova.
  for (const f of data.user.factors ?? []) {
    if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data: fator, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    issuer: "FinView",
    friendlyName: "App autenticador",
  });
  if (error) {
    if (error.code === "mfa_totp_enroll_not_enabled") return { mensagem: "A verificação em duas etapas não está disponível agora." };
    return falha;
  }
  return { fator: { id: fator.id, qr: fator.totp.qr_code, segredo: fator.totp.secret } };
}

/** Passo 2: o primeiro código certo ativa a verificação. Devolve o código de recuperação. */
export async function concluirDuasEtapas(_prev: EstadoCodigo, formData: FormData): Promise<EstadoCodigo> {
  const usuario = await getUsuario();
  const fatorId = z.uuid().safeParse(formData.get("fatorId"));
  const codigo = digitosDoCodigo(formData.get("codigo"));
  if (!fatorId.success) return { mensagem: "Feche esta janela e comece de novo." };
  if (!codigo) return { mensagem: "Digite os 6 números do app autenticador." };

  const supabase = await createClient();
  const conferido = await conferirCodigo(supabase, fatorId.data, codigo);
  if (!conferido.ok) return { mensagem: conferido.mensagem };

  await registrarEventoSeguranca("duas_etapas_ativada", { userId: usuario.id });
  const recuperacao = await trocarCodigoDeRecuperacao(supabase, usuario.id);
  // Os outros aparelhos entram de novo, já com o código.
  await supabase.auth.signOut({ scope: "others" });
  return { concluido: true, codigo: recuperacao ?? undefined };
}

/** Cria outro código de recuperação; o anterior deixa de valer. */
export async function trocarCodigo(_prev: EstadoCodigo, formData: FormData): Promise<EstadoCodigo> {
  const identidade = await confirmarIdentidade(formData);
  if ("mensagem" in identidade) return { mensagem: identidade.mensagem };
  await identidade.encerrar();
  const codigo = await trocarCodigoDeRecuperacao(await createClient(), identidade.userId);
  return codigo ? { concluido: true, codigo } : { mensagem: "Não foi possível gerar o código. Tente de novo." };
}

export async function desativarDuasEtapas(_prev: EstadoCodigo, formData: FormData): Promise<EstadoCodigo> {
  const identidade = await confirmarIdentidade(formData);
  if ("mensagem" in identidade) return { mensagem: identidade.mensagem };
  await identidade.encerrar();

  const supabase = await createClient();
  const falha = { mensagem: "Não foi possível desativar. Tente de novo." };
  const { data, error: erroUsuario } = await supabase.auth.getUser();
  if (erroUsuario) return falha;
  const fator = fatorAtivo(data.user);
  if (fator) {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: fator.id });
    if (error) return falha;
  }
  await supabase.from("codigos_recuperacao").delete().eq("user_id", identidade.userId);
  await registrarEventoSeguranca("duas_etapas_desativada", { userId: identidade.userId });
  await supabase.auth.refreshSession();
  refresh();
  return { concluido: true };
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
