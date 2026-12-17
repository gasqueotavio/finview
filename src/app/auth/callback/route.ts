import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { garantirCategoriasPadrao } from "@/modules/categorias/server";
import { createClient } from "@/shared/db/server";
import { registrarErro } from "@/modules/monitoramento/server";
import { destinoDepoisDeEntrar } from "@/modules/conta/server";

// Volta do login com Google: troca o código de autorização pela sessão.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      try {
        await garantirCategoriasPadrao(supabase, data.user.id);
      } catch (erro) {
        // Sem as categorias padrão a conta funciona; não vale derrubar o login por isso.
        await registrarErro({ origem: "auth", rota: "/auth/callback", mensagem: erro instanceof Error ? erro.message : String(erro) });
      }
      // Conta nova pelo Google: as boas-vindas (com o aceite dos Termos) vêm antes do início.
      redirect(await destinoDepoisDeEntrar(supabase, data.user.id));
    }
  }

  redirect("/login?erro=google");
}
