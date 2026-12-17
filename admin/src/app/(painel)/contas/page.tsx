import Link from "next/link";
import { Search } from "lucide-react";
import { consultar } from "@/lib/consultar";
import { formatarData, haQuanto, numero } from "@/lib/formato";
import type { Conta } from "@/lib/tipos";
import { formasDeLogin, situacao } from "@/lib/contas";
import { Aviso, Botao, Selo, Tabela, Titulo, cn, estiloBotao, estiloCampo } from "@/lib/ui";

const POR_PAGINA = 50;

export default async function Contas({ searchParams }: { searchParams: Promise<{ busca?: string; pagina?: string; excluida?: string }> }) {
  const { busca = "", pagina: textoPagina, excluida } = await searchParams;
  const pagina = Math.max(0, Number.parseInt(textoPagina ?? "0", 10) || 0);
  const contas = await consultar<Conta[]>("admin_usuarios", { p_busca: busca || null, p_limite: POR_PAGINA, p_pagina: pagina });
  const total = contas[0]?.total ?? 0;
  const agora = Date.now();
  const link = (p: number) => `/contas?${new URLSearchParams({ ...(busca ? { busca } : {}), pagina: String(p) })}`;

  return (
    <>
      <Titulo subtitulo={`${numero(total)} ${total === 1 ? "conta" : "contas"}${busca ? ` para “${busca}”` : ""}`}>Contas</Titulo>
      {excluida && (
        <div className="mb-5">
          <Aviso tipo="sucesso">Conta excluída. A ação está na auditoria.</Aviso>
        </div>
      )}

      <form role="search" className="mb-4 flex max-w-md gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input name="busca" defaultValue={busca} placeholder="E-mail ou id" aria-label="Buscar por e-mail ou id" className={cn(estiloCampo, "pl-9")} />
        </div>
        <Botao tamanho="grande">Buscar</Botao>
        {busca && (
          <Link href="/contas" className={estiloBotao("fantasma", "grande")}>
            Limpar
          </Link>
        )}
      </form>

      <Tabela
        colunas={["E-mail", "Criada", "Último acesso", "Login", "Duas etapas", "Sessões", "IA (30 d)", "Situação"]}
        vazia={contas.length === 0 && "Nenhuma conta encontrada."}
      >
        {contas.map((c) => (
          <tr key={c.id}>
            <td>
              <span className="flex items-center gap-2">
                <Link href={`/contas/${c.id}`} className="font-medium underline-offset-4 hover:underline">
                  {c.email ?? c.id}
                </Link>
                {c.administrador && <Selo>admin</Selo>}
              </span>
            </td>
            <td className="dinheiro whitespace-nowrap">{formatarData(c.criado_em)}</td>
            <td className="whitespace-nowrap text-muted-foreground" title={c.ultimo_acesso ?? undefined}>
              {haQuanto(c.ultimo_acesso, agora)}
            </td>
            <td>{formasDeLogin(c)}</td>
            <td>{c.duas_etapas ? <Selo tipo="sucesso">ativa</Selo> : <span className="text-muted-foreground">não</span>}</td>
            <td className="dinheiro">{c.sessoes_ativas}</td>
            <td className="dinheiro">{c.leituras_ia_30_dias}</td>
            <td>{situacao(c)}</td>
          </tr>
        ))}
      </Tabela>

      <nav className="mt-4 flex gap-2" aria-label="Páginas">
        {pagina > 0 && (
          <Link href={link(pagina - 1)} className={estiloBotao("contorno")}>
            ← Anteriores
          </Link>
        )}
        {(pagina + 1) * POR_PAGINA < total && (
          <Link href={link(pagina + 1)} className={estiloBotao("contorno")}>
            Próximas →
          </Link>
        )}
      </nav>
    </>
  );
}
