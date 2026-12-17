import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { COOKIE_VOLTA_CONTA } from "@/modules/auth/server";
import { garantirCategoriasPadrao } from "@/modules/categorias/server";
import { createClient } from "@/shared/db/server";
import { registrarErro, registrarEventoSeguranca } from "@/modules/monitoramento/server";
import { destinoDepoisDeEntrar, fatorAtivo } from "@/modules/conta/server";

// Volta do login com Google: troca o código de autorização pela sessão.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      await registrarEventoSeguranca("login_google", { userId: data.user.id });
      // Verificação em duas etapas: o resto (inclusive a volta a Minha conta) fica para depois do código.
      if (fatorAtivo(data.user)) redirect("/verificar");

      // Entrou de novo só para confirmar a identidade (confirmarComGoogle)? Vale uma volta só.
      const loja = await cookies();
      const voltarParaConta = loja.has(COOKIE_VOLTA_CONTA);
      if (voltarParaConta) loja.delete(COOKIE_VOLTA_CONTA);

      try {
        await garantirCategoriasPadrao(supabase, data.user.id);
      } catch (erro) {
        // Sem as categorias padrão a conta funciona; não vale derrubar o login por isso.
        await registrarErro({ origem: "auth", rota: "/auth/callback", mensagem: erro instanceof Error ? erro.message : String(erro) });
      }
      // Conta nova pelo Google: as boas-vindas (com o aceite dos Termos) vêm antes do início.
      const destino = await destinoDepoisDeEntrar(supabase, data.user.id);
      redirect(voltarParaConta && destino === "/dashboard" ? "/conta" : destino);
    }
  }

  redirect("/login?erro=google");
}
