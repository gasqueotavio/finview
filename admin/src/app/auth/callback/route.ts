import { NextResponse, type NextRequest } from "next/server";
import { registrarNoPainel } from "@/lib/registro";
import { criarCliente } from "@/lib/supabase";

// Volta do Google: troca o código pela sessão e segue para o código do app autenticador.
export async function GET(request: NextRequest) {
  const para = (caminho: string) => NextResponse.redirect(new URL(caminho, request.url), 303);
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return para("/entrar?erro=google");

  const supabase = await criarCliente();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("volta do Google no painel falhou", error.code, error.message);
    return para("/entrar?erro=google");
  }

  // O painel exige o app autenticador: sem ele, nem continua.
  const temFator = (data.user.factors ?? []).some((f) => f.factor_type === "totp" && f.status === "verified");
  if (!temFator) {
    await registrarNoPainel(supabase, "painel_recusado");
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    return para("/entrar?motivo=sem-duas-etapas");
  }
  return para("/entrar/codigo");
}
