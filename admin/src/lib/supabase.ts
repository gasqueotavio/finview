import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { opcoesDosCookies } from "./cookies";

// Cliente com a chave pública e a sessão de quem está no painel. Tudo o que ele pode ver ou
// fazer é decidido pelo banco (funções admin_*, ver a migration 29 do FinView).

export async function criarCliente() {
  const loja = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookieOptions: opcoesDosCookies,
    cookies: {
      getAll: () => loja.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) loja.set(name, value, options);
        } catch {
          // Em Server Component não dá para gravar cookie; o proxy já renovou a sessão.
        }
      },
    },
  });
}

export type Cliente = Awaited<ReturnType<typeof criarCliente>>;
