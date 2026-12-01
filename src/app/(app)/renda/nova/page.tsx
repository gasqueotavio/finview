import { connection } from "next/server";
import { Suspense } from "react";
import { Cabecalho } from "@/shared/componentes/cabecalho";
import { Skeleton } from "@/shared/ui/skeleton";
import { hojeEmBrasilia } from "@/shared/formato";
import { FormRenda } from "@/modules/renda/ui/form-renda";

export const metadata = { title: "Nova renda · FinView" };

export default function NovaRendaPage() {
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <Cabecalho
        voltarPara="/renda"
        titulo="Nova renda"
        subtitulo="Com o que entra no mês, o início mostra quanto sobra depois de pagar as contas."
      />
      <Suspense fallback={<Skeleton className="h-80 rounded-md" aria-busy aria-label="Carregando" />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  await connection();
  return <FormRenda hoje={hojeEmBrasilia()} />;
}
