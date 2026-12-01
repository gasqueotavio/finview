import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
import { Cabecalho } from "@/shared/componentes/cabecalho";
import { Skeleton } from "@/shared/ui/skeleton";
import { obterCartao } from "@/modules/cartoes/server";
import { FormCartao } from "@/modules/cartoes/ui/form-cartao";

export const metadata = { title: "Editar cartão · FinView" };

export default function EditarCartaoPage({ params }: PageProps<"/cartoes/[id]/editar">) {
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

async function Conteudo({ params }: Pick<PageProps<"/cartoes/[id]/editar">, "params">) {
  await connection();
  const parsed = z.uuid().safeParse((await params).id);
  if (!parsed.success) notFound();

  const cartao = await obterCartao(parsed.data);
  if (!cartao) notFound();

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <Cabecalho
        voltarPara="/cartoes"
        titulo="Editar cartão"
        subtitulo={cartao.arquivado ? "Arquivado: não aparece na hora de lançar um gasto." : undefined}
      />
      <FormCartao cartao={cartao} />
    </div>
  );
}
