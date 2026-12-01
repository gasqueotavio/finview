import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
import { Cabecalho } from "@/shared/componentes/cabecalho";
import { Skeleton } from "@/shared/ui/skeleton";
import { obterCategoria } from "@/modules/categorias/server";
import { FormCategoria } from "@/modules/categorias/ui/form-categoria";

export const metadata = { title: "Editar categoria · FinView" };

export default function EditarCategoriaPage({ params }: PageProps<"/categorias/[id]/editar">) {
  return (
    <Suspense
      fallback={
        <div className="flex max-w-3xl flex-col gap-6" aria-busy aria-label="Carregando">
          <Skeleton className="h-10 w-64 rounded-md" />
          <Skeleton className="h-72 rounded-md" />
        </div>
      }
    >
      <Conteudo params={params} />
    </Suspense>
  );
}

async function Conteudo({ params }: Pick<PageProps<"/categorias/[id]/editar">, "params">) {
  await connection();
  const parsed = z.uuid().safeParse((await params).id);
  if (!parsed.success) notFound();

  const categoria = await obterCategoria(parsed.data);
  if (!categoria) notFound();

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <Cabecalho
        voltarPara="/categorias"
        titulo="Editar categoria"
        subtitulo={
          categoria.arquivada
            ? "Arquivada: não aparece na hora de escolher a categoria, mas as contas antigas continuam com ela."
            : "O novo nome e a nova cor valem também para as contas que já usam esta categoria."
        }
      />
      <FormCategoria categoria={categoria} />
    </div>
  );
}
