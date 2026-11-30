import { connection } from "next/server";
import { Suspense } from "react";
import { SearchX } from "lucide-react";
import { Valor } from "@/shared/componentes/dinheiro";
import { Skeleton } from "@/shared/ui/skeleton";
import { hojeEmBrasilia } from "@/shared/formato";
import { listarCategorias } from "@/modules/categorias/server";
import { LIMITE_HISTORICO, buscarLancamentos } from "@/modules/lancamentos/server";
import { lerFiltros, periodoPadrao } from "@/modules/lancamentos";
import { FiltrosHistoricoForm } from "@/modules/lancamentos/ui/filtros-historico";
import { ListaHistorico } from "@/modules/lancamentos/ui/lista-historico";
import type { CategoriaResumida } from "@/modules/lancamentos/ui/lista-contas";

export const metadata = { title: "Histórico · FinView" };

export default function HistoricoPage({ searchParams }: PageProps<"/lancamentos">) {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl font-semibold tracking-[-0.02em]">Histórico</h1>
      <Suspense
        fallback={
          <div className="flex flex-col gap-8" aria-busy aria-label="Carregando">
            <Skeleton className="h-28 rounded-md" />
            <Skeleton className="h-96 rounded-lg" />
          </div>
        }
      >
        <Conteudo searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Conteudo({ searchParams }: Pick<PageProps<"/lancamentos">, "searchParams">) {
  await connection();
  const hoje = hojeEmBrasilia();
  const params = await searchParams;
  const filtros = lerFiltros(params, hoje);
  const padrao = periodoPadrao(hoje);
  const filtrando =
    filtros.de !== padrao.de || filtros.ate !== padrao.ate || Boolean(filtros.categoria || filtros.situacao || filtros.texto);

  const [{ lancamentos, limiteAtingido }, listaCategorias] = await Promise.all([
    buscarLancamentos(filtros),
    listarCategorias({ incluirArquivadas: true }),
  ]);
  const categorias: Record<string, CategoriaResumida> = Object.fromEntries(
    listaCategorias.map((c) => [c.id, { chave: c.chave, nome: c.nome, cor: c.cor, arquivada: c.arquivada }]),
  );

  const pagas = lancamentos.filter((l) => l.situacao === "pago");
  const abertas = lancamentos.filter((l) => l.situacao !== "pago");
  const totalPago = pagas.reduce((s, l) => s + (l.valorPago ?? l.valor), 0);
  const totalAberto = abertas.reduce((s, l) => s + l.valor, 0);

  return (
    <>
      {/* Remonta ao mudar a URL, para os campos mostrarem os filtros aplicados. */}
      <FiltrosHistoricoForm key={JSON.stringify(filtros)} filtros={filtros} categorias={categorias} filtrando={filtrando} />

      {lancamentos.length === 0 ? (
        <div className="flex flex-col items-start gap-2 border-y py-10">
          <SearchX className="size-5 text-muted-foreground" />
          <p className="font-semibold">Nada encontrado</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Nenhum lançamento com esses filtros. Tente outro período ou menos palavras na busca.
          </p>
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-3 divide-x border-y">
            <div className="min-w-0 py-4 pr-4 md:pr-6">
              <dt className="text-xs text-muted-foreground">Encontrados</dt>
              <dd className="dinheiro mt-1 text-xl font-medium tracking-[-0.02em]">{lancamentos.length}</dd>
            </div>
            <div className="min-w-0 px-4 py-4 md:px-6">
              <dt className="text-xs text-muted-foreground">Pago</dt>
              <dd className="mt-1 truncate text-xl font-medium tracking-[-0.02em]">
                <Valor valor={totalPago} />
              </dd>
            </div>
            <div className="min-w-0 px-4 py-4 md:px-6">
              <dt className="text-xs text-muted-foreground">A pagar</dt>
              <dd className="mt-1 truncate text-xl font-medium tracking-[-0.02em]">
                <Valor valor={totalAberto} />
              </dd>
            </div>
          </dl>

          {limiteAtingido && (
            <p className="text-[13px] text-muted-foreground">
              O período tem muitos lançamentos: só os {LIMITE_HISTORICO} mais recentes entraram na lista e na busca.
              Diminua o período para ver os mais antigos.
            </p>
          )}

          <ListaHistorico lancamentos={lancamentos} categorias={categorias} hoje={hoje} />
        </>
      )}
    </>
  );
}
