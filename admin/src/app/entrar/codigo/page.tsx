import { redirect } from "next/navigation";
import { criarCliente } from "@/lib/supabase";
import { FormCodigo } from "./form-codigo";

export default async function Codigo() {
  const supabase = await criarCliente();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/entrar");
  return (
    <main className="entrada">
      <h1>Verificação em duas etapas</h1>
      <p className="apoio">Abra o app autenticador e digite o código do FinView.</p>
      <FormCodigo />
      <form action="/sair" method="post">
        <button type="submit" className="link">Usar outra conta</button>
      </form>
    </main>
  );
}
