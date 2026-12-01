import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
import { Cabecalho } from "@/shared/componentes/cabecalho";
import { Skeleton } from "@/shared/ui/skeleton";
import { obterRenda } from "@/modules/renda/server";
import { formatarData } from "@/shared/formato";
import { FormEditarRenda } from "@/modules/renda/ui/form-editar-renda";

export const metadata = { title: "Editar renda · FinView" };

export default function EditarRendaPage({ params }: PageProps<"/renda/[id]/editar">) {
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

async function Conteudo({ params }: Pick<PageProps<"/renda/[id]/editar">, "params">) {
  await connection();
  const parsed = z.uuid().safeParse((await params).id);
  if (!parsed.success) notFound();

  const renda = await obterRenda(parsed.data);
  if (!renda) notFound();

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <Cabecalho
        voltarPara="/renda"
        titulo={renda.encerradaEm ? renda.descricao : "Editar renda"}
        subtitulo={renda.encerradaEm ? `Encerrada em ${formatarData(renda.encerradaEm)}.` : undefined}
      />
      <FormEditarRenda renda={renda} />
    </div>
  );
}
