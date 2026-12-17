import Link from "next/link";
import { consultar } from "@/lib/consultar";
import { NOMES_ACAO, formatarDataHora } from "@/lib/formato";
import type { RegistroAuditoria } from "@/lib/tipos";

export default async function Auditoria() {
  const registros = await consultar<RegistroAuditoria[]>("admin_auditoria", { p_limite: 300 });
  return (
    <section>
      <h1>Auditoria do painel</h1>
      <p className="apoio">
        Cada ação feita aqui, com quem fez, em qual conta e o motivo. Ficam 2 anos. Conta excluída aparece só pelo id.
      </p>
      <div className="tabela">
        <table>
          <thead>
            <tr>
              <th>Quando</th>
              <th>Administrador</th>
              <th>Ação</th>
              <th>Conta</th>
              <th>Motivo</th>
            </tr>
          </thead>
          <tbody>
            {registros.map((r) => (
              <tr key={r.id}>
                <td>{formatarDataHora(r.quando)}</td>
                <td>{r.admin_email ?? "—"}</td>
                <td>{NOMES_ACAO[r.acao] ?? r.acao}</td>
                <td>
                  {r.alvo_email ? <Link href={`/contas/${r.alvo_id}`}>{r.alvo_email}</Link> : <code title="conta excluída">{r.alvo_id}</code>}
                </td>
                <td>{r.motivo}</td>
              </tr>
            ))}
            {registros.length === 0 && (
              <tr>
                <td colSpan={5}>Nenhuma ação registrada.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
