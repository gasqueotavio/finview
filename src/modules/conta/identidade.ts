import "server-only";
import { redirect } from "next/navigation";
import { createPublicClient } from "@/shared/db/publico";
import { createClient } from "@/shared/db/server";
import { entrouComGoogleAgora, metodoDe, type MetodoConfirmacao } from "./login-recente";

// Excluir a conta e baixar todos os dados pedem uma prova de que é a própria pessoa: uma sessão
// esquecida aberta (computador emprestado, celular desbloqueado) não basta.

async function sessaoAtual() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login");
  const { sub, email, app_metadata, amr } = data.claims;
  return {
    id: sub,
    email: String(email ?? ""),
    metodo: metodoDe(app_metadata?.providers),
    googleRecente: entrouComGoogleAgora(amr),
  };
}

export type Confirmacao = { metodo: MetodoConfirmacao; googleRecente: boolean };

/** O que a tela precisa pedir: senha, entrar de novo com o Google, ou nada (acabou de entrar). */
export async function obterConfirmacao(): Promise<Confirmacao> {
  const { metodo, googleRecente } = await sessaoAtual();
  return { metodo, googleRecente };
}

/** Confere a senha (ou o login recente com Google). */
export async function confirmarIdentidade(formData: FormData): Promise<{ userId: string } | { mensagem: string }> {
  const sessao = await sessaoAtual();

  if (sessao.metodo === "google") {
    return sessao.googleRecente ? { userId: sessao.id } : { mensagem: "Para continuar, entre de novo com o Google." };
  }

  const senha = formData.get("senha");
  if (typeof senha !== "string" || !senha) return { mensagem: "Digite sua senha." };
  const captcha = formData.get("captchaToken");

  // Cliente sem cookies: conferir a senha não troca a sessão deste navegador. Passa pelo mesmo
  // limite de tentativas e captcha do login.
  const avulso = createPublicClient();
  const { data, error } = await avulso.auth.signInWithPassword({
    email: sessao.email,
    password: senha,
    options: { captchaToken: typeof captcha === "string" && captcha ? captcha : undefined },
  });
  if (error) {
    if (error.code === "captcha_failed") {
      return { mensagem: "Não conseguimos confirmar que você não é um robô. Aguarde a verificação e tente de novo." };
    }
    if (error.code === "over_request_rate_limit") return { mensagem: "Muitas tentativas. Aguarde alguns minutos." };
    if (error.code === "invalid_credentials") return { mensagem: "Senha incorreta." };
    return { mensagem: "Não foi possível conferir a senha agora. Tente de novo." };
  }
  // A conferência abriu uma sessão só dela: encerra (as outras continuam).
  await avulso.auth.signOut({ scope: "local" });
  return data.user.id === sessao.id ? { userId: sessao.id } : { mensagem: "Senha incorreta." };
}
