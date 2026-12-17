"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { COOKIE_RECUPERACAO, COOKIE_VOLTA_CONTA, marcaDeRecuperacaoValida, opcoesDoCookieDeVolta } from "./recuperacao";
import { garantirCategoriasPadrao } from "@/modules/categorias/server";
import { CAMPO_ACEITE_CADASTRO, CAMPO_VERSAO_VISTA, VERSAO_POLITICA, VERSAO_TERMOS, type AceiteCadastro } from "@/modules/conta";
import {
  conferirCodigo,
  desligarComRecuperacao,
  destinoDepoisDeEntrar,
  digitosDoCodigo,
  fatorAtivo,
  type ResultadoCodigo,
} from "@/modules/conta/server";
import { createClient } from "@/shared/db/server";
import { registrarErro, registrarEventoSeguranca } from "@/modules/monitoramento/server";
import { cadastroSchema, esqueciSenhaSchema, loginSchema, novaSenhaSchema } from "./validacoes";

export type EstadoForm = {
  mensagem?: string;
  sucesso?: boolean;
  erros?: Record<string, string[] | undefined>;
};

/** Token do Cloudflare Turnstile (campo do CampoCaptcha). Sem captcha configurado, vem vazio. */
function captchaDo(formData: FormData) {
  const token = formData.get("captchaToken");
  return typeof token === "string" && token ? token : undefined;
}

// Com o captcha ligado no Supabase, o token é obrigatório no cadastro, no login e na recuperação.
const MENSAGEM_CAPTCHA = "Não conseguimos confirmar que você não é um robô. Aguarde a verificação e tente de novo.";

/**
 * Captcha recusado: registra a mensagem exata do Supabase no monitoramento ("no captcha_token
 * found" = o token não chegou; outra = token inválido, ex.: chave secreta errada no Supabase).
 */
async function recusaDoCaptcha(rota: string, mensagem: string) {
  await registrarErro({ origem: "captcha", rota, mensagem });
  return { mensagem: MENSAGEM_CAPTCHA };
}

export async function entrar(_prev: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    senha: formData.get("senha"),
  });
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.senha,
    options: { captchaToken: captchaDo(formData) },
  });

  if (error) {
    if (error.code === "captcha_failed") return recusaDoCaptcha("/login", error.message);
    await registrarEventoSeguranca("login_falhou", { email: parsed.data.email });
    // Mensagem genérica para não revelar se o e-mail existe.
    if (error.code === "email_not_confirmed") {
      return { mensagem: "Confirme seu e-mail antes de entrar." };
    }
    return { mensagem: "E-mail ou senha inválidos." };
  }

  await registrarEventoSeguranca("login", { userId: data.user.id });
  // Verificação em duas etapas: antes do código, o banco não deixa ler nem preparar nada.
  if (fatorAtivo(data.user)) redirect("/verificar");

  await prepararConta(supabase, data.user.id, "/login");
  // Primeiro acesso: as boas-vindas configuram a conta antes do início.
  redirect(await destinoDepoisDeEntrar(supabase, data.user.id));
}

/** Segunda etapa do login: o código do app autenticador. */
export async function verificarCodigo(_prev: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const codigo = digitosDoCodigo(formData.get("codigo"));
  if (!codigo) return { mensagem: "Digite os 6 números do app autenticador." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) redirect("/login");
  const fator = fatorAtivo(data.user);
  const conferido: ResultadoCodigo = fator ? await conferirCodigo(supabase, fator.id, codigo) : { ok: true };
  if (!conferido.ok) {
    await registrarEventoSeguranca("codigo_falhou", { userId: data.user.id });
    return { mensagem: conferido.mensagem };
  }
  redirect(await destinoDepoisDoCodigo(supabase, data.user.id));
}

/** Sem o celular: o código de recuperação desliga a verificação em duas etapas. */
export async function usarRecuperacao(_prev: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) redirect("/login");
  const conferido = await desligarComRecuperacao(supabase, formData.get("recuperacao"));
  if (!conferido.ok) {
    await registrarEventoSeguranca("codigo_falhou", { userId: data.user.id });
    return { mensagem: conferido.mensagem };
  }
  await registrarEventoSeguranca("codigo_recuperacao_usado", { userId: data.user.id });
  const destino = await destinoDepoisDoCodigo(supabase, data.user.id);
  // Minha conta mostra que a verificação está desligada e deixa ativar no celular novo.
  redirect(destino === "/dashboard" ? "/conta" : destino);
}

/** Continua de onde o código interrompeu: a troca de senha, a volta a Minha conta ou o login. */
async function destinoDepoisDoCodigo(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const loja = await cookies();
  if (marcaDeRecuperacaoValida(loja.get(COOKIE_RECUPERACAO)?.value, userId)) return "/redefinir-senha";
  const destino = await destinoDepoisDeEntrar(supabase, userId);
  if (!loja.has(COOKIE_VOLTA_CONTA)) return destino;
  loja.delete(COOKIE_VOLTA_CONTA);
  return destino === "/dashboard" ? "/conta" : destino;
}

/** Categorias padrão da conta. Se falhar, registra e segue: a conta funciona sem elas. */
async function prepararConta(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, rota: string) {
  try {
    await garantirCategoriasPadrao(supabase, userId);
  } catch (erro) {
    await registrarErro({ origem: "auth", rota, mensagem: erro instanceof Error ? erro.message : String(erro) });
  }
}

export async function cadastrar(_prev: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const parsed = cadastroSchema.safeParse({
    email: formData.get("email"),
    senha: formData.get("senha"),
    confirmacao: formData.get("confirmacao"),
    aceite: formData.get("aceite") ?? undefined,
  });
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors };

  // A conta ainda não tem sessão: o aceite vai no user_metadata e vira registro nas boas-vindas.
  const aceite: AceiteCadastro = { termos: VERSAO_TERMOS, politica: VERSAO_POLITICA, em: new Date().toISOString() };
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.senha,
    options: {
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm`,
      // Quem se cadastra aceita a Política vigente: não precisa do aviso de mudança.
      data: { [CAMPO_VERSAO_VISTA]: VERSAO_POLITICA, [CAMPO_ACEITE_CADASTRO]: aceite },
      captchaToken: captchaDo(formData),
    },
  });

  if (error) {
    if (error.code === "captcha_failed") return recusaDoCaptcha("/cadastro", error.message);
    if (error.code === "weak_password") {
      return { mensagem: "Senha fraca ou já exposta em vazamentos. Escolha outra." };
    }
    return { mensagem: "Não foi possível criar a conta. Tente novamente." };
  }

  // Mesmo retorno para e-mail novo ou já cadastrado (evita enumeração de contas).
  return { sucesso: true, mensagem: "Enviamos um link de confirmação para o seu e-mail." };
}

// Login com Google (OAuth/PKCE). Na volta, /auth/callback troca o código pela sessão.
// Se já existir conta com o mesmo e-mail verificado, o Supabase vincula as duas formas de login.
export async function entrarComGoogle() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback`,
      // sempre mostra o seletor de contas do Google
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) redirect("/login?erro=google");
  redirect(data.url);
}

/**
 * Para quem não tem senha (só entra com Google): entra de novo antes de excluir a conta ou baixar
 * os dados. O /auth/callback vê o cookie e volta para Minha conta.
 */
export async function confirmarComGoogle() {
  (await cookies()).set(COOKIE_VOLTA_CONTA, "1", opcoesDoCookieDeVolta);
  await entrarComGoogle();
}

export async function pedirNovaSenha(_prev: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const parsed = esqueciSenhaSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/redefinir-senha`,
    captchaToken: captchaDo(formData),
  });

  // Antes da resposta genérica: sem isso, um captcha recusado pareceria "link enviado".
  if (error?.code === "captcha_failed") return recusaDoCaptcha("/esqueci-senha", error.message);

  if (error?.code === "over_email_send_rate_limit") {
    return { mensagem: "Muitos pedidos seguidos. Aguarde alguns minutos e tente de novo." };
  }

  // O Supabase não devolve erro para e-mail sem conta: um erro aqui é falha de verdade (envio do
  // e-mail fora do ar, por exemplo). Dizer "enviamos" faria a pessoa esperar um link que não vem.
  if (error) {
    await registrarErro({ origem: "auth", rota: "/esqueci-senha", mensagem: `${error.code ?? ""} ${error.message}` });
    return { mensagem: "Não foi possível enviar o link agora. Tente de novo em alguns minutos." };
  }

  // Mesmo retorno exista ou não a conta (evita revelar quais e-mails estão cadastrados).
  return {
    sucesso: true,
    mensagem: "Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. Abra-o neste mesmo navegador.",
  };
}

export async function definirNovaSenha(_prev: EstadoForm, formData: FormData): Promise<EstadoForm> {
  const parsed = novaSenhaSchema.safeParse({
    senha: formData.get("senha"),
    confirmacao: formData.get("confirmacao"),
  });
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors };

  const supabase = await createClient();
  // Só a sessão que veio do link de recuperação troca a senha (ver recuperacao.ts).
  const { data: sessao } = await supabase.auth.getClaims();
  const loja = await cookies();
  if (!sessao?.claims?.sub || !marcaDeRecuperacaoValida(loja.get(COOKIE_RECUPERACAO)?.value, sessao.claims.sub)) {
    return { mensagem: "Para trocar a senha, peça um link novo em “Esqueci minha senha”." };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.senha });

  if (error) {
    if (error.code === "weak_password") return { mensagem: "Senha fraca ou já exposta em vazamentos. Escolha outra." };
    if (error.code === "same_password") return { mensagem: "A nova senha precisa ser diferente da atual." };
    if (error.code === "session_not_found") return { mensagem: "O link expirou. Peça um novo em “Esqueci minha senha”." };
    // Quem ativou a verificação em duas etapas também precisa do código para trocar a senha.
    if (error.code === "insufficient_aal") redirect("/verificar");
    if (error.code === "reauthentication_needed") {
      return { mensagem: "Por segurança, peça um link novo em “Esqueci minha senha” e troque a senha por ele." };
    }
    return { mensagem: "Não foi possível trocar a senha. Tente novamente." };
  }

  await registrarEventoSeguranca("senha_trocada", { userId: sessao.claims.sub });
  // Encerra as sessões nos outros aparelhos: quem pediu a troca pode ter perdido o controle da senha antiga.
  await supabase.auth.signOut({ scope: "others" });
  // A marca vale uma troca só.
  loja.delete(COOKIE_RECUPERACAO);
  redirect("/dashboard?senha=alterada");
}

export async function sair() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
