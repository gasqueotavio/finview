import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { FormVerificar } from "@/modules/auth/ui/form-verificar";
import { faltaSegundoFator } from "@/modules/conta/server";
import { createClient } from "@/shared/db/server";
import { getUsuario } from "@/shared/sessao";

// Segunda etapa do login de quem ativou a verificação em duas etapas.
export default function VerificarPage() {
  return (
    <>
      <h1 className="mb-7 text-2xl font-semibold tracking-[-0.02em]">Verificação em duas etapas</h1>
      <Suspense>
        <Conteudo />
      </Suspense>
    </>
  );
}

async function Conteudo() {
  await connection();
  await getUsuario();
  if (!(await faltaSegundoFator(await createClient()))) redirect("/dashboard");
  return <FormVerificar />;
}
