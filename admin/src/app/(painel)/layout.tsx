import { exigirAdmin } from "@/lib/acesso";
import { Navegacao } from "./navegacao";

export default async function Painel({ children }: { children: React.ReactNode }) {
  const { email } = await exigirAdmin();
  return (
    <div className="painel">
      <header>
        <strong>FinView · Administração</strong>
        <Navegacao />
        <div className="quem">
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
