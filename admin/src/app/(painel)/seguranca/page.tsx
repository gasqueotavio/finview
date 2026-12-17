import Link from "next/link";
import { consultar } from "@/lib/consultar";
import { EVENTOS_DE_ALERTA, NOMES_EVENTO, formatarDataHora } from "@/lib/formato";
import type { Evento } from "@/lib/tipos";

export default async function Seguranca({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const { tipo } = await searchParams;
  const filtro = tipo && tipo in NOMES_EVENTO ? tipo : null;
  const eventos = await consultar<Evento[]>("admin_eventos", { p_tipo: filtro, p_limite: 300 });

  return (
    <section>
      <h1>Segurança</h1>
      <p className="apoio">
        Logins, recusas, troca de senha, duas etapas, exportações e exclusões. Ficam 180 dias. Falha de login com e-mail que
        não existe aparece sem conta.
      </p>

      <nav className="filtros" aria-label="Filtrar por evento">
        <Link href="/seguranca" aria-current={!filtro ? "page" : undefined}>Todos</Link>
        {Object.entries(NOMES_EVENTO)
          .filter(([chave]) => chave !== "cadastro")
          .map(([chave, nome]) => (
            <Link key={chave} href={`/seguranca?tipo=${chave}`} aria-current={filtro === chave ? "page" : undefined}>
              {nome}
            </Link>
          ))}
      </nav>

      <div className="tabela">
        <table>
          <thead>
            <tr>
              <th>Quando</th>
              <th>Evento</th>
              <th>Conta</th>
            </tr>
          </thead>
          <tbody>
            {eventos.map((e) => (
              <tr key={e.id} className={EVENTOS_DE_ALERTA.has(e.tipo) ? "alerta" : undefined}>
                <td>{formatarDataHora(e.quando)}</td>
                <td>{NOMES_EVENTO[e.tipo] ?? e.tipo}</td>
                <td>{e.user_id ? <Link href={`/contas/${e.user_id}`}>{e.email ?? e.user_id}</Link> : "—"}</td>
              </tr>
            ))}
            {eventos.length === 0 && (
              <tr>
                <td colSpan={3}>Nenhum evento.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
