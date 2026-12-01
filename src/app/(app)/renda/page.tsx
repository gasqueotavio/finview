import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { Valor } from "@/shared/componentes/dinheiro";
import { Skeleton } from "@/shared/ui/skeleton";
import { listarRendas } from "@/modules/renda/server";
import type { Renda } from "@/modules/renda";
import { formatarData } from "@/shared/formato";
import { cn } from "@/shared/utils";

export const metadata = { title: "Renda · FinView" };

export default function RendaPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">Renda</h1>
        <Link
          href="/renda/nova"
          className="flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          <Plus className="size-4" />
          Nova renda
        </Link>
      </div>
      <Suspense
        fallback={
          <div className="flex flex-col gap-8" aria-busy aria-label="Carregando">
            <Skeleton className="h-20 rounded-md" />
            <Skeleton className="h-48 rounded-lg" />
          </div>
        }
      >
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  await connection();
  const rendas = await listarRendas();
  const ativas = rendas.filter((r) => r.encerradaEm === null);
  const encerradas = rendas.filter((r) => r.encerradaEm !== null);

  if (rendas.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 border-y py-10">
        <p className="font-semibold">Nenhuma renda cadastrada</p>
        <p className="max-w-md text-sm text-muted-foreground">
          Cadastre o salário e o que mais entra todo mês. Assim o início mostra quanto sobra depois de pagar as contas.
        </p>
        <Link
          href="/renda/nova"
          className="mt-2 flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground"
        >
          <Plus className="size-4" />
          Cadastrar renda
        </Link>
      </div>
    );
  }

  const mensal = ativas.reduce((s, r) => s + r.valor, 0);

  return (
    <>
      <dl className="grid grid-cols-2 divide-x border-y">
        <div className="min-w-0 py-4 pr-4 md:pr-6">
          <dt className="text-xs text-muted-foreground">Renda por mês</dt>
          <dd className="mt-1 text-xl font-medium tracking-[-0.02em]">
            <Valor valor={mensal} estimado={ativas.some((r) => r.valorVariavel)} />
          </dd>
          <dd className="mt-0.5 text-xs text-muted-foreground">sem contar entradas avulsas</dd>
        </div>
        <div className="min-w-0 px-4 py-4 md:px-6">
          <dt className="text-xs text-muted-foreground">Fontes ativas</dt>
          <dd className="dinheiro mt-1 text-xl font-medium tracking-[-0.02em]">{ativas.length}</dd>
          <dd className="mt-0.5 text-xs text-muted-foreground">{encerradas.length} encerradas</dd>
        </div>
      </dl>

      {ativas.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-[15px] font-semibold">Todo mês</h2>
          <Lista rendas={ativas} />
        </section>
      )}

      <p className="text-[13px] text-muted-foreground">
        Entradas que não se repetem (13º, freela, restituição) também entram por{" "}
        <Link href="/renda/nova" className="font-medium text-foreground underline underline-offset-4">
          Nova renda
        </Link>
        , desligando &ldquo;Todo mês&rdquo;. Elas aparecem no início, no mês em que entram.
      </p>

      {encerradas.length > 0 && (
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
            <ChevronDown className="size-3.5 -rotate-90 transition-transform group-open:rotate-0" />
            <span>
              <span className="font-medium text-foreground">Encerradas</span> · {encerradas.length}
            </span>
          </summary>
          <div className="mt-3">
            <Lista rendas={encerradas} />
          </div>
        </details>
      )}
    </>
  );
}

function Lista({ rendas }: { rendas: Renda[] }) {
  return (
    <ul className="-mx-4 divide-y border-y bg-card md:mx-0 md:rounded-lg md:border">
      {rendas.map((r) => {
        const encerrada = r.encerradaEm !== null;
        return (
          <li key={r.id}>
            <Link
              href={`/renda/${r.id}/editar`}
              className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
            >
              <span className="min-w-0 flex-1">
                <span className={cn("block truncate text-sm font-medium", encerrada && "text-muted-foreground")}>{r.descricao}</span>
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                  {encerrada
                    ? `Encerrada em ${formatarData(r.encerradaEm!)}`
                    : `Todo dia ${r.dia}${r.valorVariavel ? " · valor variável" : ""}`}
                </span>
              </span>
              <Valor
                valor={r.valor}
                estimado={r.valorVariavel && !encerrada}
                className={cn("shrink-0 text-sm font-medium", encerrada && "font-normal text-muted-foreground")}
              />
              <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
