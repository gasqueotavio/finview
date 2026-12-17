import { redirect } from "next/navigation";
import { connection } from "next/server";
import { MoedaProvider } from "@/shared/componentes/moeda";
import { obterPerfil } from "../perfil";

/**
 * Envolve as telas logadas: quem ainda não digitou o código da verificação em duas etapas vai para
 * ele, quem ainda não passou pelas boas-vindas vai para elas, e as
 * páginas recebem a moeda da pessoa. Se a leitura do perfil falhar, segue em reais.
 */
export async function ComPerfil({ children }: { children: React.ReactNode }) {
  // O cliente do Supabase usa Date.now(), que o Next não aceita na parte pré-renderizada.
  await connection();
  const perfil = await obterPerfil();
  if (perfil?.faltaCodigo) redirect("/verificar");
  if (perfil && !perfil.boasVindasConcluidas) redirect("/boas-vindas");
  return <MoedaProvider moeda={perfil?.moeda ?? "BRL"}>{children}</MoedaProvider>;
}
