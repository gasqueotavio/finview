import { exigirAdmin } from "@/lib/acesso";
import { Navegacao } from "./navegacao";

// Endereço do FinView, para voltar ao app (opcional).
const FINVIEW = process.env.NEXT_PUBLIC_FINVIEW_URL;

export default async function Painel({ children }: { children: React.ReactNode }) {
  const { email } = await exigirAdmin();
  return (
    <div className="painel">
      <header>
        <strong>FinView · Administração</strong>
        <Navegacao />
        <div className="quem">
          {FINVIEW && <a href={FINVIEW}>Abrir o FinView</a>}
          <span>{email}</span>
          <form action="/sair" method="post">
            <button type="submit" className="link">Sair</button>
          </form>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
