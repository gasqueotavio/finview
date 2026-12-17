import { NextResponse, type NextRequest } from "next/server";
import { criarCliente } from "@/lib/supabase";

/** Botão "Sair": encerra a sessão do painel (no Supabase e neste navegador) e volta para /entrar. */
export async function POST(request: NextRequest) {
  const supabase = await criarCliente();
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  return NextResponse.redirect(new URL("/entrar", request.url), 303);
}
