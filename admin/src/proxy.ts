import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Renova a sessão a cada pedido (o token dura 1 hora) e manda quem não entrou para /entrar.
// A conferência de verdade (administrador com o segundo fator) é feita em cada página e no banco.
// /entrar?motivo=... (sessão vencida, conta sem acesso) encerra a sessão aqui, onde dá para
// apagar os cookies também quando quem mandou para lá foi uma página ou uma server action.

const PUBLICAS = ["/entrar", "/sair", "/auth/"];

export async function proxy(request: NextRequest) {
  let resposta = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/" },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        for (const { name, value } of lista) request.cookies.set(name, value);
        resposta = NextResponse.next({ request });
        for (const { name, value, options } of lista) resposta.cookies.set(name, value, options);
      },
    },
  });

  if (request.nextUrl.pathname === "/entrar" && request.nextUrl.searchParams.has("motivo")) {
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    return resposta;
  }

  const { data } = await supabase.auth.getClaims();
  const publica = PUBLICAS.some((p) => request.nextUrl.pathname.startsWith(p));
  if (!data?.claims && !publica) {
    const destino = NextResponse.redirect(new URL("/entrar", request.url));
    for (const c of resposta.cookies.getAll()) destino.cookies.set(c);
    return destino;
  }
  return resposta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt).*)"],
};
