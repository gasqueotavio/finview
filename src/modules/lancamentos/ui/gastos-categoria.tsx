import Link from "next/link";
import { Valor } from "@/shared/componentes/dinheiro";
import { AmostraCategoria } from "@/shared/componentes/icones";
import type { Lancamento } from "../dados";
import { totaisPorCategoria, ultimoDiaDoMes } from "../historico";
import { formatarMoeda } from "@/shared/formato";
import { cn } from "@/shared/utils";
import type { CategoriaResumida } from "./lista-contas";

// Barras horizontais de uma cor só (magnitude), da maior para a menor.
// Até 5 categorias nomeadas; o resto vira "Outras" (mais cores não ajudariam a ler).
const MAXIMO_NOMEADAS = 5;

type Fatia = { id: string; nome: string; cor: string | null; total: number; anterior: number | null };

export function GastosPorCategoria({
  lancamentos,
  categorias,
  mes,
  anterior,
  moeda,
}: {
  lancamentos: Lancamento[];
  categorias: Record<string, CategoriaResumida>;
  /** "AAAA-MM": cada categoria leva ao histórico dela neste mês. */
  mes: string;
  /** Lançamentos do mês anterior, para comparar. */
  anterior?: { nome: string; lancamentos: Lancamento[] };
  /** Código ISO da moeda da pessoa (para o texto de dica de cada categoria). */
  moeda: string;
}) {
  const totais = totaisPorCategoria(lancamentos);
  const totaisAnteriores = anterior ? totaisPorCategoria(anterior.lancamentos) : null;

  const fatias: Fatia[] = [...totais.entries()]
    .map(([id, total]) => {
      const c = categorias[id];
      return {
        id,
        nome: c?.nome ?? "Sem categoria",
        cor: c?.cor ?? null,
        total,
        anterior: totaisAnteriores ? (totaisAnteriores.get(id) ?? 0) : null,
      };
    })
    .sort((a, b) => b.total - a.total);

  if (fatias.length === 0) return null;

  const nomeadas = fatias.slice(0, MAXIMO_NOMEADAS);
  const resto = fatias.slice(MAXIMO_NOMEADAS);
  if (resto.length > 0) {
    nomeadas.push({ id: "outras", nome: `Outras (${resto.length})`, cor: null, total: resto.reduce((s, f) => s + f.total, 0), anterior: null });
  }

  const totalGeral = fatias.reduce((s, f) => s + f.total, 0);
  const totalAnterior = totaisAnteriores ? [...totaisAnteriores.values()].reduce((s, v) => s + v, 0) : null;
  const maior = Math.max(...nomeadas.map((f) => f.total));
  const periodo = `de=${mes}-01&ate=${ultimoDiaDoMes(`${mes}-01`)}`;

  return (
    // id: destino do "Ver para onde o dinheiro foi" do balanço do mês.
    <section id="por-categoria" className="flex scroll-mt-20 flex-col gap-4">
      <div className="flex items-baseline justify-between gap-4 border-b pb-3">
        <h2 className="text-[15px] font-semibold">Por categoria</h2>
        <Valor valor={totalGeral} className="text-[13px] text-muted-foreground" />
      </div>
      <ul className="flex flex-col gap-3.5">
        {nomeadas.map((f) => {
          const pct = totalGeral > 0 ? (f.total / totalGeral) * 100 : 0;
          const conteudo = (
            <>
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="flex min-w-0 items-center gap-2">
                  <AmostraCategoria cor={f.cor} />
                  <span className="truncate group-hover:underline group-hover:underline-offset-4">{f.nome}</span>
                </span>
                <span className="flex shrink-0 items-baseline gap-2">
                  <Valor valor={f.total} className="font-medium" />
                  <span className="dinheiro w-8 text-right text-[11px] text-muted-foreground">{pct.toFixed(0)}%</span>
                </span>
              </div>
              <div className="mt-1.5 h-1 rounded-[1px] bg-chart-track" aria-hidden>
                <div
                  className="h-full rounded-[1px] bg-chart-1 transition-[width] duration-500"
                  style={{ width: `${Math.max(1.5, (f.total / maior) * 100)}%` }}
                />
              </div>
              {f.anterior !== null && anterior && <Variacao atual={f.total} anterior={f.anterior} nomeDoMes={anterior.nome} />}
            </>
          );
          return (
            <li key={f.id} title={`${f.nome}: ${formatarMoeda(f.total, moeda)} (${pct.toFixed(0)}% do mês)`}>
              {f.id === "outras" ? (
                conteudo
              ) : (
                <Link href={`/lancamentos?categoria=${f.id}&${periodo}`} className="group block">
                  {conteudo}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">
        Inclui contas pagas e a pagar do mês. Juros e estornos da fatura do cartão não entram.
        {totalAnterior !== null && anterior && totalAnterior > 0 && (
          <>
            {" "}
            Em {anterior.nome}: <Valor valor={totalAnterior} />.
          </>
        )}
      </p>
    </section>
  );
}

/** "R$ 120,00 a mais que em outubro" (na moeda da pessoa). Mais gasto em vermelho discreto, menos em verde. */
function Variacao({ atual, anterior, nomeDoMes }: { atual: number; anterior: number; nomeDoMes: string }) {
  const diferenca = Math.round((atual - anterior) * 100) / 100;
  if (anterior === 0) {
    return <p className="mt-1 text-[11px] text-muted-foreground">Não teve em {nomeDoMes}</p>;
  }
  if (diferenca === 0) {
    return <p className="mt-1 text-[11px] text-muted-foreground">Igual a {nomeDoMes}</p>;
  }
  return (
    <p className={cn("mt-1 text-[11px]", diferenca > 0 ? "text-critico" : "text-sucesso")}>
      <Valor valor={Math.abs(diferenca)} /> {diferenca > 0 ? "a mais" : "a menos"} que em {nomeDoMes}
    </p>
  );
}
