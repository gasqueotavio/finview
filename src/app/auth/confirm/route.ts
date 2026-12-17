import type { EmailOtpType, User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { garantirCategoriasPadrao } from "@/modules/categorias/server";
import { COOKIE_RECUPERACAO, criarMarcaDeRecuperacao, opcoesDoCookie } from "@/modules/auth/server";
import { registrarErro } from "@/modules/monitoramento/server";
import { destinoDepoisDeEntrar, fatorAtivo } from "@/modules/conta/server";
import { createClient } from "@/shared/db/server";
import { mesmaOrigem } from "@/shared/origem";

// Destino dos links enviados por e-mail (confirmação de cadastro e recuperação de senha).
//
//  - Template personalizado: /auth/confirm?token_hash=...&type=email|recovery (funciona em qualquer
//    navegador). O GET NÃO gasta o token: leva a /auth/confirmar, onde a pessoa clica em Continuar
//    (POST aqui). Assim o pré-carregamento de links do Outlook/Gmail/WhatsApp não gasta o link antes
//    da hora, e outro site não consegue logar alguém na conta de outra pessoa com um link dela.
//  - Template padrão (PKCE): /auth/confirm?code=... Só funciona no navegador que pediu (cookie do
//    verificador), então pode ser trocado direto no GET.

const TIPOS: EmailOtpType[] = ["email", "signup", "recovery", "email_change", "invite", "magiclink"];

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const code = searchParams.get("code");
  const recuperacao = type === "recovery" || searchParams.get("next") === "/redefinir-senha";

  if (tokenHash && type) {
    const confirmar = new URL("/auth/confirmar", request.url);
    confirmar.searchParams.set("token_hash", tokenHash);
    confirmar.searchParams.set("type", type);
    return NextResponse.redirect(confirmar);
  }

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return concluir(request, supabase, data.user, recuperacao);
  }

  return falha(request, recuperacao);
}

export async function POST(request: NextRequest) {
  // Só aceita o clique vindo do próprio site (o formulário de /auth/confirmar).
  if (!mesmaOrigem(request.headers, request.nextUrl.host)) return new Response("Origem não permitida", { status: 403 });

  const dados = await request.formData();
  const tokenHash = dados.get("token_hash");
  const type = dados.get("type");
  const recuperacao = type === "recovery";
  if (typeof tokenHash !== "string" || !TIPOS.includes(type as EmailOtpType)) return falha(request, recuperacao);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ type: type as EmailOtpType, token_hash: tokenHash });
  if (error || !data.user) return falha(request, recuperacao);
  return concluir(request, supabase, data.user, recuperacao);
}

/** Sessão criada: prepara a conta e segue. Na recuperação, marca a sessão para poder trocar a senha. */
async function concluir(
  request: NextRequest,
  supabase: Awaited<ReturnType<typeof createClient>>,
  user: User,
  recuperacao: boolean,
) {
  const userId = user.id;
  if (recuperacao) (await cookies()).set(COOKIE_RECUPERACAO, criarMarcaDeRecuperacao(userId), opcoesDoCookie);
  // Verificação em duas etapas: o código vem antes, inclusive para criar a senha nova.
  if (fatorAtivo(user)) return NextResponse.redirect(new URL("/verificar", request.url), 303);

  try {
    await garantirCategoriasPadrao(supabase, userId);
  } catch (erro) {
    // Sem as categorias padrão a conta funciona; não vale derrubar a entrada por isso.
    await registrarErro({ origem: "auth", rota: "/auth/confirm", mensagem: erro instanceof Error ? erro.message : String(erro) });
  }
  // 303: depois do POST, o navegador abre o destino com GET.
  // Cadastro confirmado: primeiro acesso, então as boas-vindas.
  const destino = recuperacao ? "/redefinir-senha" : await destinoDepoisDeEntrar(supabase, userId);
  return NextResponse.redirect(new URL(destino, request.url), 303);
}

function falha(request: NextRequest, recuperacao: boolean) {
  return NextResponse.redirect(new URL(recuperacao ? "/esqueci-senha?erro=link" : "/login?erro=confirmacao", request.url), 303);
}
