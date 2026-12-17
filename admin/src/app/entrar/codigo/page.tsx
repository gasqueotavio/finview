import { redirect } from "next/navigation";
import { criarCliente } from "@/lib/supabase";
import { TelaEntrada } from "../tela";
import { FormCodigo } from "./form-codigo";

export default async function Codigo() {
  const supabase = await criarCliente();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return (
    <TelaEntrada>
      <h1 className="mb-1.5 text-2xl font-semibold tracking-[-0.02em]">Verificação em duas etapas</h1>
      <p className="mb-7 text-sm text-muted-foreground">Abra o app autenticador no celular e digite o código do FinView.</p>
      <FormCodigo />
      <form action="/sair" method="post" className="mt-5 text-[13px] text-muted-foreground">
        <button className="underline-offset-4 transition-colors hover:text-foreground hover:underline">Usar outra conta</button>
      </form>
    </TelaEntrada>
  );
}
