import Link from "next/link";
import { consultar } from "@/lib/consultar";
import { NOMES_ACAO, formatarDataHora } from "@/lib/formato";
import type { RegistroAuditoria } from "@/lib/tipos";
import { Tabela, Titulo } from "@/lib/ui";

export default async function Auditoria() {
  const registros = await consultar<RegistroAuditoria[]>("admin_auditoria", { p_limite: 300 });
  return (
    <>
      <Titulo subtitulo="Cada ação feita aqui, com quem fez, em qual conta e o motivo. Ficam 2 anos. Conta excluída aparece só pelo id.">
        Auditoria
      </Titulo>
      <Tabela colunas={["Quando", "Administrador", "Ação", "Conta", "Motivo"]} vazia={registros.length === 0 && "Nenhuma ação registrada."}>
        {registros.map((r) => (
          <tr key={r.id}>
            <td className="dinheiro whitespace-nowrap">{formatarDataHora(r.quando)}</td>
            <td>{r.admin_email ?? "—"}</td>
            <td className="whitespace-nowrap">{NOMES_ACAO[r.acao] ?? r.acao}</td>
            <td>
              {r.alvo_email ? (
                <Link href={`/contas/${r.alvo_id}`} className="underline-offset-4 hover:underline">
                  {r.alvo_email}
                </Link>
              ) : (
                <code className="dinheiro text-xs text-muted-foreground" title="conta excluída">
                  {r.alvo_id}
                </code>
              )}
            </td>
            <td>{r.motivo}</td>
          </tr>
        ))}
      </Tabela>
    </>
  );
}
