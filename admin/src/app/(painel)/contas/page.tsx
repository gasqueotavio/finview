import Link from "next/link";
import { consultar } from "@/lib/consultar";
import { formatarData, haQuanto, numero } from "@/lib/formato";
import type { Conta } from "@/lib/tipos";

const POR_PAGINA = 50;

export default async function Contas({ searchParams }: { searchParams: Promise<{ busca?: string; pagina?: string; excluida?: string }> }) {
  const { busca = "", pagina: textoPagina, excluida } = await searchParams;
  const pagina = Math.max(0, Number.parseInt(textoPagina ?? "0", 10) || 0);
  const contas = await consultar<Conta[]>("admin_usuarios", { p_busca: busca || null, p_limite: POR_PAGINA, p_pagina: pagina });
  const total = contas[0]?.total ?? 0;
  const agora = Date.now();
  const link = (p: number) => `/contas?${new URLSearchParams({ ...(busca ? { busca } : {}), pagina: String(p) })}`;

  return (
    <section>
      <h1>Contas</h1>
      {excluida && <p className="sucesso" role="status">Conta excluída. A ação está na auditoria.</p>}
      <form className="busca" role="search">
        <input name="busca" defaultValue={busca} placeholder="E-mail ou id" aria-label="Buscar por e-mail ou id" />
        <button type="submit">Buscar</button>
        {busca && <Link href="/contas">Limpar</Link>}
      </form>

      <p className="apoio">{numero(total)} {total === 1 ? "conta" : "contas"}</p>

      <div className="tabela">
        <table>
          <thead>
            <tr>
              <th>E-mail</th>
              <th>Criada</th>
              <th>Último acesso</th>
              <th>Login</th>
              <th>Duas etapas</th>
              <th>Sessões</th>
              <th>IA (30 d)</th>
              <th>Situação</th>
            </tr>
          </thead>
          <tbody>
            {contas.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link href={`/contas/${c.id}`}>{c.email ?? c.id}</Link>
                  {c.administrador && <span className="selo">admin</span>}
                </td>
                <td>{formatarData(c.criado_em)}</td>
                <td title={c.ultimo_acesso ?? undefined}>{haQuanto(c.ultimo_acesso, agora)}</td>
                <td>{c.provedores.map((p) => (p === "email" ? "senha" : p)).join(", ") || "—"}</td>
                <td>{c.duas_etapas ? "sim" : "não"}</td>
                <td>{c.sessoes_ativas}</td>
                <td>{c.leituras_ia_30_dias}</td>
                <td>
                  {c.bloqueado_ate ? (
                    <span className="selo alerta">bloqueada</span>
                  ) : !c.email_confirmado ? (
                    <span className="selo">e-mail não confirmado</span>
                  ) : !c.boas_vindas_feitas ? (
                    <span className="selo">sem boas-vindas</span>
                  ) : (
                    "ok"
                  )}
                </td>
              </tr>
            ))}
            {contas.length === 0 && (
              <tr>
                <td colSpan={8}>Nenhuma conta encontrada.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <nav className="paginas" aria-label="Páginas">
        {pagina > 0 && <Link href={link(pagina - 1)}>← Anteriores</Link>}
        {(pagina + 1) * POR_PAGINA < total && <Link href={link(pagina + 1)}>Próximas →</Link>}
      </nav>
    </section>
  );
}
