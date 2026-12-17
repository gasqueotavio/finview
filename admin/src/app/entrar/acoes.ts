"use server";

import { redirect } from "next/navigation";
import { criarCliente } from "@/lib/supabase";

export type EstadoEntrada = { mensagem?: string; tentativa?: number };

/** Encerra a sessão aqui mesmo (a action grava cookies) e mostra o motivo em /entrar. */
async function recusar(supabase: Awaited<ReturnType<typeof criarCliente>>, motivo: "sem-duas-etapas" | "sem-acesso"): Promise<never> {
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  redirect(`/entrar?motivo=${motivo}`);
}

const texto = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

/** Primeira etapa: e-mail e senha da conta do FinView. */
export async function entrar(anterior: EstadoEntrada, formData: FormData): Promise<EstadoEntrada> {
  const tentativa = (anterior.tentativa ?? 0) + 1;
  const email = texto(formData.get("email"));
  const senha = typeof formData.get("senha") === "string" ? (formData.get("senha") as string) : "";
  if (!email || !senha) return { mensagem: "Preencha e-mail e senha.", tentativa };

  const supabase = await criarCliente();
  const token = texto(formData.get("captchaToken"));
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: senha,
    options: { captchaToken: token || undefined },
  });
  if (error) {
    if (error.code === "captcha_failed") return { mensagem: "A verificação anti-robô falhou. Aguarde e tente de novo.", tentativa };
    return { mensagem: "E-mail ou senha inválidos.", tentativa };
  }

  // O painel exige o app autenticador: sem ele, nem continua.
  const temFator = (data.user.factors ?? []).some((f) => f.factor_type === "totp" && f.status === "verified");
  if (!temFator) await recusar(supabase, "sem-duas-etapas");
  redirect("/entrar/codigo");
}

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
    if (erroCodigo.code === "mfa_verification_failed") return { mensagem: "Código errado ou vencido. Tente o próximo." };
    return { mensagem: "Não foi possível conferir o código. Tente de novo." };
  }

  const { data: ok } = await supabase.rpc("admin_ok");
  if (!ok) await recusar(supabase, "sem-acesso");
  redirect("/");
}
