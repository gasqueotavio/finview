"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { registrarNoPainel } from "@/lib/registro";
import { criarCliente } from "@/lib/supabase";

export type EstadoEntrada = { mensagem?: string };

/** Endereço deste painel, para o Google voltar para cá (o Supabase só aceita os da lista de Redirect URLs). */
async function origem() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const protocolo = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${protocolo}://${host}`;
}

/** Primeira etapa: a conta Google (a mesma do FinView). A volta é em /auth/callback. */
export async function entrarComGoogle() {
  const supabase = await criarCliente();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await origem()}/auth/callback`, queryParams: { prompt: "select_account" } },
  });
  if (error || !data.url) {
    console.error("login do painel com Google falhou", error?.code, error?.message);
    redirect("/entrar?erro=google");
  }
  redirect(data.url);
}

/** Registra a recusa, encerra a sessão aqui mesmo (a action grava cookies) e mostra o motivo em /entrar. */
async function recusar(supabase: Awaited<ReturnType<typeof criarCliente>>, motivo: "sem-duas-etapas" | "sem-acesso"): Promise<never> {
  await registrarNoPainel(supabase, "painel_recusado");
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  redirect(`/entrar?motivo=${motivo}`);
}

const texto = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

/** Segunda etapa: o código do app autenticador. Só então o banco reconhece o administrador. */
export async function verificarCodigo(_anterior: EstadoEntrada, formData: FormData): Promise<EstadoEntrada> {
  const codigo = texto(formData.get("codigo")).replace(/\D/g, "");
  if (codigo.length !== 6) return { mensagem: "Digite os 6 números do app autenticador." };

  const supabase = await criarCliente();
  const { data, error } = await supabase.auth.getUser();
  if (error) redirect("/entrar");
  const fator = (data.user.factors ?? []).find((f) => f.factor_type === "totp" && f.status === "verified");
  if (!fator) return recusar(supabase, "sem-duas-etapas");

  const { error: erroCodigo } = await supabase.auth.mfa.challengeAndVerify({ factorId: fator.id, code: codigo });
  if (erroCodigo) {
    if (erroCodigo.code === "mfa_verification_failed") {
      await registrarNoPainel(supabase, "painel_codigo_falhou");
      return { mensagem: "Código incorreto. Use o que está no app agora e confira se a hora do celular é automática." };
    }
    if (erroCodigo.code === "over_request_rate_limit") return { mensagem: "Muitas tentativas. Aguarde alguns minutos." };
    return { mensagem: "Não foi possível conferir o código agora. Tente de novo." };
  }

  const { data: ok } = await supabase.rpc("admin_ok");
  if (!ok) await recusar(supabase, "sem-acesso");
  await registrarNoPainel(supabase, "painel_entrou");
  redirect("/");
}
