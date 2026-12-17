import Link from "next/link";
import { consultar } from "@/lib/consultar";
import { EVENTOS_DE_ALERTA, NOMES_EVENTO, formatarDataHora } from "@/lib/formato";
import type { Evento } from "@/lib/tipos";
import { Tabela, Titulo, cn } from "@/lib/ui";

const filtro = "flex h-7 shrink-0 items-center rounded-md border px-2.5 text-[13px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

export default async function Seguranca({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const { tipo } = await searchParams;
  const escolhido = tipo && tipo in NOMES_EVENTO ? tipo : null;
  const eventos = await consultar<Evento[]>("admin_eventos", { p_tipo: escolhido, p_limite: 300 });
  const opcoes: [string | null, string][] = [[null, "Todos"], ...Object.entries(NOMES_EVENTO).filter(([chave]) => chave !== "cadastro")];

  return (
    <>
      <Titulo subtitulo="Logins, recusas, troca de senha, duas etapas, exportações, exclusões e entradas neste painel. Ficam 180 dias. Falha de login com e-mail que não existe aparece sem conta.">
        Segurança
      </Titulo>

      <nav aria-label="Filtrar por evento" className="mb-4 flex flex-wrap gap-1.5">
        {opcoes.map(([chave, nome]) => (
          <Link
            key={nome}
            href={chave ? `/seguranca?tipo=${chave}` : "/seguranca"}
            aria-current={escolhido === chave ? "page" : undefined}
            className={cn(filtro, escolhido === chave && "border-foreground bg-foreground text-background hover:bg-foreground hover:text-background")}
          >
            {nome}
          </Link>
        ))}
      </nav>

      <Tabela colunas={["Quando", "Evento", "Conta"]} vazia={eventos.length === 0 && "Nenhum evento."}>
        {eventos.map((e) => (
          <tr key={e.id} className={EVENTOS_DE_ALERTA.has(e.tipo) ? "alerta" : undefined}>
            <td className="dinheiro whitespace-nowrap">{formatarDataHora(e.quando)}</td>
            <td>{NOMES_EVENTO[e.tipo] ?? e.tipo}</td>
            <td>
              {e.user_id ? (
                <Link href={`/contas/${e.user_id}`} className="underline-offset-4 hover:underline">
                  {e.email ?? e.user_id}
                </Link>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </td>
          </tr>
        ))}
      </Tabela>
    </>
  );
}
