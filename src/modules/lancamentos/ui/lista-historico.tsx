"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, CircleCheck, Clock } from "lucide-react";
import { Valor } from "@/shared/componentes/dinheiro";
import { AmostraCategoria } from "@/shared/componentes/icones";
import { formatarData } from "@/shared/formato";
import { cn } from "@/shared/utils";
import type { Lancamento } from "../dados";
import { agruparPorMes, valorEfetivo } from "../historico";
import { FolhaLancamento } from "./folha-lancamento";
import type { CategoriaResumida } from "./lista-contas";

const nomeDoMesAno = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

/** Lançamentos agrupados por mês; tocar abre o mesmo painel do início (pagar, corrigir valor, editar, excluir). */
export function ListaHistorico({
  lancamentos,
  categorias,
  hoje,
}: {
  lancamentos: Lancamento[];
  categorias: Record<string, CategoriaResumida>;
  hoje: string;
}) {
  // Guarda só o id: depois de uma ação, o painel mostra os dados novos que vêm do servidor.
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null);
  const selecionado = lancamentos.find((l) => l.id === selecionadoId) ?? null;
  const router = useRouter();

  return (
    <>
      <div className="flex flex-col gap-8">
        {agruparPorMes(lancamentos).map(({ mes, itens, total }) => (
          <section key={mes} className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-[15px] font-semibold first-letter:uppercase">
                {nomeDoMesAno.format(new Date(`${mes}-01T00:00:00Z`))}
              </h2>
              <p className="text-[13px] text-muted-foreground">
                {itens.length} · <Valor valor={total} className="text-foreground" />
              </p>
            </div>
            <ul className="-mx-4 divide-y border-y bg-card md:mx-0 md:rounded-lg md:border">
              {itens.map((l) => (
                <Linha
                  key={l.id}
                  l={l}
                  categoria={l.categoriaId ? categorias[l.categoriaId] : undefined}
                  aoAbrir={() => setSelecionadoId(l.id)}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>

      <FolhaLancamento
        lancamento={selecionado}
        categoria={selecionado?.categoriaId ? categorias[selecionado.categoriaId] : undefined}
        categorias={categorias}
        hoje={hoje}
        aoFechar={() => setSelecionadoId(null)}
        // A fatura (todos os gastos dela, pagar, ajuste) fica no início, no mês do vencimento.
        aoAbrirFatura={(l) => router.push(`/dashboard?mes=${l.dataVencimento.slice(0, 7)}&fatura=${l.cartaoId}:${l.dataVencimento}`)}
      />
    </>
  );
}

function Linha({ l, categoria, aoAbrir }: { l: Lancamento; categoria?: CategoriaResumida; aoAbrir: () => void }) {
  const paga = l.situacao === "pago";
  const atrasada = l.situacao === "atrasado";

  return (
    <li>
      <button
        type="button"
        onClick={aoAbrir}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50"
      >
        <span className="dinheiro w-11 shrink-0 text-[13px] text-muted-foreground">{formatarData(l.dataVencimento).slice(0, 5)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{l.descricao}</span>
          <span className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
            <AmostraCategoria cor={categoria?.cor} />
            <span className="truncate">{categoria?.nome ?? "Sem categoria"}</span>
            <span aria-hidden>·</span>
            {paga ? (
              <span className="flex shrink-0 items-center gap-1">
                <CircleCheck className="size-3 text-sucesso" />
                Paga
              </span>
            ) : atrasada ? (
              <span className="flex shrink-0 items-center gap-1 font-medium text-critico">
                <CircleAlert className="size-3" />
                Atrasada
              </span>
            ) : (
              <span className="flex shrink-0 items-center gap-1">
                <Clock className="size-3" />A pagar
              </span>
            )}
          </span>
        </span>
        <Valor
          valor={valorEfetivo(l)}
          estimado={l.valorEstimado && !paga}
          className={cn("shrink-0 text-right text-sm font-medium", paga && "font-normal text-muted-foreground")}
        />
      </button>
    </li>
  );
}
