import Link from "next/link";
import { Plus } from "lucide-react";
import { Valor } from "@/shared/componentes/dinheiro";
import { formatarMoeda } from "@/shared/formato";
import { cn } from "@/shared/utils";
import { descreverMes, type MesDoBalanco } from "../balanco";

// Sobra mês a mês: coluna para cima quando sobrou, para baixo quando faltou (par divergente
// azul/vermelho, validado para daltonismo). Meses ainda não fechados são previsão: só contorno.
// Mês sem renda cadastrada não tem coluna (não dá para dizer se sobrou).

const ALTURA = 132; // px da área das colunas
const mesCurto = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" });
const mesLongo = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const data = (mes: string) => new Date(`${mes}-01T00:00:00Z`);
const rotuloCurto = (mes: string) => mesCurto.format(data(mes)).replace(".", "");

/** `moeda`: código ISO da pessoa (só para o texto lido pelos leitores de tela). */
export function GraficoMeses({ meses, selecionado, moeda }: { meses: MesDoBalanco[]; selecionado: string; moeda: string }) {
  const comRenda = meses.filter((m) => m.situacao !== "sem_renda");
  if (comRenda.length === 0) return <GraficoVazio />;

  const maxSobra = Math.max(0, ...comRenda.map((m) => m.sobra));
  const maxFalta = Math.max(0, ...comRenda.map((m) => -m.sobra));
  const total = maxSobra + maxFalta || 1;
  // A linha do zero fica onde a escala pede: só sobras = no pé; só faltas = no topo.
  const alturaCima = (ALTURA * maxSobra) / total;
  const alturaBaixo = ALTURA - alturaCima;
  const temPrevisao = meses.some((m) => m.tempo !== "passado");

  return (
    <section className="flex flex-col gap-3" aria-labelledby="titulo-mes-a-mes">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="titulo-mes-a-mes" className="text-[15px] font-semibold">
          Mês a mês
        </h2>
        {/* Legenda: a cor nunca é a única pista (o tooltip e a tabela dizem "sobrou"/"faltou"). */}
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-[2px] bg-grafico-sobra" />
            Sobrou
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-[2px] bg-grafico-falta" />
            Faltou
          </li>
          {temPrevisao && (
            <li className="flex items-center gap-1.5">
              <span aria-hidden className="size-2.5 rounded-[2px] border-[1.5px] border-muted-foreground" />
              Previsão
            </li>
          )}
        </ul>
      </div>

      <ol className="grid" style={{ gridTemplateColumns: `repeat(${meses.length}, minmax(0, 1fr))` }}>
        {meses.map((m, i) => {
          const atual = m.mes === selecionado;
          const semRenda = m.situacao === "sem_renda";
          const sobrou = m.sobra >= 0;
          const cor = sobrou ? "var(--grafico-sobra)" : "var(--grafico-falta)";
          const altura = semRenda ? 0 : Math.max(2, (Math.abs(m.sobra) / total) * ALTURA);
          const previsao = m.tempo !== "passado";
          const { titulo } = descreverMes(m);
          // Tooltip das pontas alinhado para dentro, para não sair da tela.
          const lado = i < 2 ? "left-0" : i > meses.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2";

          return (
            <li key={m.mes} className="group relative">
              <Link
                href={`?mes=${m.mes}`}
                scroll={false}
                aria-current={atual ? "date" : undefined}
                aria-label={`${mesLongo.format(data(m.mes))}: ${semRenda ? "sem renda cadastrada" : `${sobrou ? "sobrou" : "faltou"} ${formatarMoeda(Math.abs(m.sobra), moeda)}`}${previsao ? " (previsão)" : ""}`}
                className="flex flex-col items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-foreground/30"
              >
                {/* Metade de cima: sobras. Metade de baixo: faltas. A borda entre elas é a linha do zero. */}
                <span className="flex w-full items-end justify-center" style={{ height: alturaCima }}>
                  {!semRenda && sobrou && <Barra altura={altura} cor={cor} previsao={previsao} cima destaque={atual} />}
                </span>
                <span aria-hidden className="relative h-px w-full bg-border">
                  {/* Sem renda: sem coluna (não dá para dizer se sobrou), só um traço para não parecer falha. */}
                  {semRenda && <span className="absolute top-1/2 left-1/2 h-0.5 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted-foreground/60" />}
                </span>
                <span className="flex w-full items-start justify-center" style={{ height: alturaBaixo }}>
                  {!semRenda && !sobrou && <Barra altura={altura} cor={cor} previsao={previsao} destaque={atual} />}
                </span>
                <span className={cn("mt-2 text-[11px] text-muted-foreground", atual && "font-semibold text-foreground")}>
                  {rotuloCurto(m.mes)}
                </span>
                <span aria-hidden className={cn("mt-0.5 h-0.5 w-4 rounded-full", atual ? "bg-foreground" : "bg-transparent")} />
              </Link>

              {/* Tooltip: no hover e no foco do teclado. O valor vem primeiro e forte; o rótulo, depois. */}
              <div
                role="tooltip"
                className={cn(
                  "pointer-events-none absolute bottom-full z-20 mb-1 hidden w-44 rounded-md border bg-popover p-2.5 text-xs shadow-md group-focus-within:block group-hover:block",
                  lado,
                )}
              >
                <p className="font-medium first-letter:uppercase">{mesLongo.format(data(m.mes))}</p>
                <p className="text-muted-foreground">{previsao ? `${titulo} (previsão)` : titulo}</p>
                {!semRenda && (
                  <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
                    <dt className="text-muted-foreground">Entrou</dt>
                    <dd className="text-right">
                      {m.estimado && "≈ "}
                      <Valor valor={m.entrou} />
                    </dd>
                    <dt className="text-muted-foreground">Saiu</dt>
                    <dd className="text-right">
                      <Valor valor={m.saiu} />
                    </dd>
                    <dt className="flex items-center gap-1.5 text-muted-foreground">
                      <span aria-hidden className="h-0.5 w-2.5 rounded-full" style={{ background: cor }} />
                      {sobrou ? "Sobrou" : "Faltou"}
                    </dt>
                    <dd className="text-right font-semibold">
                      <Valor valor={Math.abs(m.sobra)} />
                    </dd>
                  </dl>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <details className="text-xs">
        <summary className="w-fit cursor-pointer text-muted-foreground hover:text-foreground">Ver em tabela</summary>
        <table className="mt-2 w-full max-w-md text-left">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1 font-normal">Mês</th>
              <th className="py-1 text-right font-normal">Entrou</th>
              <th className="py-1 text-right font-normal">Saiu</th>
              <th className="py-1 text-right font-normal">Sobra</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {meses.map((m) => (
              <tr key={m.mes}>
                <td className="py-1 first-letter:uppercase">
                  {rotuloCurto(m.mes)}
                  {m.tempo !== "passado" && <span className="text-muted-foreground"> (prev.)</span>}
                </td>
                <td className="py-1 text-right">
                  <Valor valor={m.entrou} />
                </td>
                <td className="py-1 text-right">
                  <Valor valor={m.saiu} />
                </td>
                <td className="py-1 text-right font-medium">
                  {m.situacao === "sem_renda" ? "—" : <Valor valor={m.sobra} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

// Alturas das colunas de exemplo do estado vazio (em % da área de cima / de baixo).
const EXEMPLO = [55, 30, -35, 70, 20, 45, -20, 60];

/**
 * Conta nova, sem renda em nenhum mês: o lugar do gráfico continua lá, com colunas de exemplo
 * em cinza (decorativas, sem valores), explicando o que vai aparecer e como começar.
 */
function GraficoVazio() {
  const link =
    "inline-flex items-center gap-1.5 rounded-md border bg-card px-3 py-1.5 text-[13px] font-medium transition-colors hover:bg-muted";
  return (
    <section className="flex flex-col gap-3" aria-labelledby="titulo-mes-a-mes">
      <h2 id="titulo-mes-a-mes" className="text-[15px] font-semibold">
        Mês a mês
      </h2>
      <div className="relative">
        <div aria-hidden className="grid grid-cols-8">
          {EXEMPLO.map((v, i) => (
            <div key={i} className="flex flex-col items-center">
              <span className="flex w-full items-end justify-center" style={{ height: ALTURA * 0.62 }}>
                {v > 0 && <span className="block w-[55%] max-w-7 rounded-t-[4px] bg-muted-foreground/20" style={{ height: `${v}%` }} />}
              </span>
              <span className="h-px w-full bg-border" />
              <span className="flex w-full items-start justify-center" style={{ height: ALTURA * 0.38 }}>
                {v < 0 && <span className="block w-[55%] max-w-7 rounded-b-[4px] bg-muted-foreground/20" style={{ height: `${-v * 2}%` }} />}
              </span>
            </div>
          ))}
        </div>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-4 text-center">
          <p className="max-w-xs rounded-md bg-background/85 px-2 py-1 text-[13px] text-muted-foreground backdrop-blur-sm">
            Cadastre o que entra e as contas do mês: aqui aparece quanto sobrou (ou faltou) em cada mês.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link href="/renda/nova" className={link}>
              <Plus className="size-3.5" />
              Renda
            </Link>
            <Link href="/compromissos/novo" className={link}>
              <Plus className="size-3.5" />
              Conta do mês
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Coluna fina, ponta arredondada (4px) do lado do valor, presa na linha do zero. Previsão: só contorno. */
function Barra({ altura, cor, previsao, cima, destaque }: { altura: number; cor: string; previsao: boolean; cima?: boolean; destaque: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "block w-[55%] max-w-7 transition-[height,opacity] duration-500 group-hover:opacity-80",
        cima ? "rounded-t-[4px]" : "rounded-b-[4px]",
        !destaque && "opacity-75",
      )}
      style={{
        height: altura,
        background: previsao ? `color-mix(in srgb, ${cor} 18%, transparent)` : cor,
        border: previsao ? `1.5px solid ${cor}` : undefined,
      }}
    />
  );
}
