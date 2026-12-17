import { redirect } from "next/navigation";
import { MoedaProvider } from "@/shared/componentes/moeda";
import { obterPerfil } from "../perfil";

/**
 * Envolve as telas logadas: quem ainda não passou pelas boas-vindas vai para elas, e as
 * páginas recebem a moeda da pessoa. Se a leitura do perfil falhar, segue em reais.
 */
export async function ComPerfil({ children }: { children: React.ReactNode }) {
  const perfil = await obterPerfil();
  if (perfil && !perfil.boasVindasConcluidas) redirect("/boas-vindas");
  return <MoedaProvider moeda={perfil?.moeda ?? "BRL"}>{children}</MoedaProvider>;
}
