import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_EXPORTACAO, exportarMeusDados, liberacaoValida } from "@/modules/conta/server";
import { hojeEmBrasilia } from "@/shared/formato";
import { getUsuario } from "@/shared/sessao";

// Baixa um arquivo JSON com todos os dados do usuário logado (getUsuario redireciona quem não tem
// sessão). Só funciona logo depois de confirmar a senha em Minha conta (liberarExportacao).
export async function GET() {
  const usuario = await getUsuario();
  if (!liberacaoValida((await cookies()).get(COOKIE_EXPORTACAO)?.value, usuario.id)) redirect("/conta");

  const dados = await exportarMeusDados();

  return new Response(JSON.stringify(dados, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="finview-meus-dados-${hojeEmBrasilia()}.json"`,
      // Dado pessoal: nunca guardar em cache compartilhado.
      "Cache-Control": "private, no-store",
    },
  });
}
