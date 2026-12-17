import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { obterPerfil } from "@/modules/conta/server";
import { cadastroAtual, primeiroNome } from "@/modules/boas-vindas/server";
import { Assistente } from "@/modules/boas-vindas/ui/assistente";
import { getUsuario } from "@/shared/sessao";
import { hojeEmBrasilia } from "@/shared/formato";
import { Skeleton } from "@/shared/ui/skeleton";

// Primeiro acesso: configura a conta (fora do layout das telas logadas, sem menu).
export default function BoasVindasPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-5 pt-24" aria-busy aria-label="Carregando">
          <Skeleton className="h-4 w-28 rounded-sm" />
          <Skeleton className="h-12 w-80 rounded-md" />
          <Skeleton className="h-40 rounded-lg" />
        </div>
      }
    >
      <Conteudo />
    </Suspense>
  );
}

async function Conteudo() {
  await connection();
  await getUsuario();
  const [perfil, nome, existentes] = await Promise.all([obterPerfil(), primeiroNome(), cadastroAtual()]);
  if (perfil?.faltaCodigo) redirect("/verificar");
  // Já configurou (ou o perfil não pôde ser lido): segue para o início.
  if (!perfil || perfil.boasVindasConcluidas) redirect("/dashboard");
  // Quem já usava o FinView vê o que tem (só leitura) e começa com a moeda atual marcada.
  return <Assistente nome={nome} hoje={hojeEmBrasilia()} existentes={existentes} moedaAtual={perfil.moeda} />;
}
