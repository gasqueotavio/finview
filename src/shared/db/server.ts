import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { opcoesDosCookiesDeSessao } from "@/shared/db/cookies";
import type { Database } from "@/shared/db/database";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: opcoesDosCookiesDeSessao,
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Chamado a partir de um Server Component, onde cookies são somente leitura.
            // O proxy já renova a sessão a cada requisição, então pode ser ignorado.
          }
        },
      },
    },
  );
}
