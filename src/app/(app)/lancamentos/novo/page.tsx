import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Cabecalho } from "@/shared/componentes/cabecalho";
import { Skeleton } from "@/shared/ui/skeleton";
import { listarCategorias } from "@/modules/categorias/server";
import { listarCartoes } from "@/modules/cartoes/server";
import { consentiuLeituraIA } from "@/modules/leitura-ia/server";
import { hojeEmBrasilia } from "@/shared/formato";
import { iaConfigurada } from "@/modules/leitura-ia/server";
import { NovoGasto } from "@/modules/lancamentos/ui/novo-gasto";

export const metadata = { title: "Novo gasto · FinView" };

export default function NovoGastoPage() {
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <Cabecalho
        voltarPara="/dashboard"
        titulo="Novo gasto"
        subtitulo={
          <>
            Para algo pontual. Se repete ou é parcelado,{" "}
            <Link href="/compromissos/novo" className="font-medium text-foreground underline underline-offset-4">
              cadastre como recorrente
            </Link>
            .
          </>
        }
      />
      <Suspense
        fallback={
          <div className="flex flex-col gap-4" aria-busy aria-label="Carregando">
            <Skeleton className="h-28 rounded-md" />
            <Skeleton className="h-56 rounded-md" />
          </div>
        }
      >
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  await connection();
  // Sem GEMINI_API_KEY o botão de leitura com IA nem aparece.
  const iaDisponivel = iaConfigurada();
  const [categorias, cartoes, consentiuIA] = await Promise.all([
    listarCategorias(),
    listarCartoes(),
    iaDisponivel ? consentiuLeituraIA() : false,
  ]);
  return (
    <NovoGasto categorias={categorias} cartoes={cartoes} hoje={hojeEmBrasilia()} iaDisponivel={iaDisponivel} consentiuIA={consentiuIA} />
  );
}
