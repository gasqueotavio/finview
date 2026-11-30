import { connection } from "next/server";
import { Suspense } from "react";
import { Cabecalho } from "@/shared/componentes/cabecalho";
import { Skeleton } from "@/shared/ui/skeleton";
import { buscarModelo } from "@/modules/compromissos";
import { listarCategorias } from "@/modules/categorias/server";
import { listarCartoes } from "@/modules/cartoes/server";
import { modelosCadastrados } from "@/modules/compromissos/server";
import { Catalogo } from "@/modules/compromissos/ui/catalogo-modelos";
import { FormCompromisso } from "@/modules/compromissos/ui/form-compromisso";

export const metadata = { title: "Novo compromisso · FinView" };

export default function NovoCompromissoPage({ searchParams }: PageProps<"/compromissos/novo">) {
  return (
    <Suspense fallback={<Esqueleto />}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}

async function Conteudo({ searchParams }: Pick<PageProps<"/compromissos/novo">, "searchParams">) {
  await connection();
  const { modelo: chave } = await searchParams;
  const modelo = buscarModelo(typeof chave === "string" ? chave : undefined);

  if (!modelo && chave !== "personalizado") {
    return (
      <div className="flex max-w-3xl flex-col gap-8">
        <Cabecalho
          voltarPara="/dashboard"
          titulo="O que você paga?"
          subtitulo="Escolha no catálogo. Use como checklist para não esquecer nenhuma conta."
        />
        <Catalogo cadastrados={[...(await modelosCadastrados())]} />
      </div>
    );
  }

  const [categorias, cartoes] = await Promise.all([listarCategorias(), listarCartoes()]);
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <Cabecalho voltarPara="/compromissos/novo" titulo={modelo?.nome ?? "Novo compromisso"} subtitulo={modelo?.exemplos} />
      <FormCompromisso modelo={modelo} categorias={categorias} cartoes={cartoes} />
    </div>
  );
}

function Esqueleto() {
  return (
    <div className="flex max-w-3xl flex-col gap-6" aria-busy aria-label="Carregando">
      <Skeleton className="h-8 w-64 rounded-md" />
      <Skeleton className="h-10 rounded-md" />
      <Skeleton className="h-64 rounded-lg" />
    </div>
  );
}
