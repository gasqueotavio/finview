import "server-only";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/shared/db/database";
import { createPublicClient } from "@/shared/db/publico";
import { createClient } from "@/shared/db/server";
import { digitosDoCodigo } from "./codigos";
import { conferirCodigo, fatorAtivo, obterSegundoFator } from "./segundo-fator";
import { entrouComGoogleAgora, metodoDe, type MetodoConfirmacao } from "./login-recente";

// Excluir a conta e baixar todos os dados pedem uma prova de que é a própria pessoa: uma sessão
// esquecida aberta (computador emprestado, celular desbloqueado) não basta.

async function sessaoAtual() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login");
  const { sub, email, app_metadata, amr } = data.claims;
  return {
    supabase: supabase as SupabaseClient<Database>,
    id: sub,
    email: String(email ?? ""),
    metodo: metodoDe(app_metadata?.providers),
    googleRecente: entrouComGoogleAgora(amr),
  };
}

export type Confirmacao = {
  metodo: MetodoConfirmacao;
  googleRecente: boolean;
  /** Além da senha, pede o código do app (com o Google, ele já é pedido ao entrar de novo). */
  pedeCodigo: boolean;
};

/** O que a tela precisa pedir: senha, entrar de novo com o Google, ou nada (acabou de entrar). */
export async function obterConfirmacao(): Promise<Confirmacao> {
  const [{ metodo, googleRecente }, { ativo }] = await Promise.all([sessaoAtual(), obterSegundoFator()]);
  return { metodo, googleRecente, pedeCodigo: ativo && metodo === "senha" };
}

export type IdentidadeConfirmada = {
  userId: string;
  /** Cliente com a sessão que acabou de entrar: é a que o banco aceita para excluir a conta. */
  supabase: SupabaseClient<Database>;
  /** Encerra a sessão aberta só para conferir a senha. Chame sempre que a conta continuar existindo. */
  encerrar: () => Promise<void>;
};

/** Confere a senha e, se a conta tem duas etapas, o código do app (ou o login recente com Google). */
export async function confirmarIdentidade(formData: FormData): Promise<IdentidadeConfirmada | { mensagem: string }> {
  const sessao = await sessaoAtual();

  if (sessao.metodo === "google") {
    if (!sessao.googleRecente) return { mensagem: "Para continuar, entre de novo com o Google." };
    return { userId: sessao.id, supabase: sessao.supabase, encerrar: async () => {} };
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
  // A conferência abriu uma sessão só dela: "local" encerra essa e mantém as outras.
  const encerrar = async () => {
    await avulso.auth.signOut({ scope: "local" });
  };
  if (data.user.id !== sessao.id) {
    await encerrar();
    return { mensagem: "Senha incorreta." };
  }
  // A sessão aberta agora só tem a senha: sem o código, o banco não a deixa fazer nada.
  const fator = fatorAtivo(data.user);
  if (fator) {
    const codigo = digitosDoCodigo(formData.get("codigo"));
    const conferido = codigo
      ? await conferirCodigo(avulso, fator.id, codigo)
      : { ok: false as const, mensagem: "Digite os 6 números do app autenticador." };
    if (!conferido.ok) {
      await encerrar();
      return { mensagem: conferido.mensagem };
    }
  }
  return { userId: sessao.id, supabase: avulso, encerrar };
}
