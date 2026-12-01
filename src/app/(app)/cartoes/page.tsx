import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChevronDown, ChevronRight, CreditCard, Plus } from "lucide-react";
import { Skeleton } from "@/shared/ui/skeleton";
import { listarCartoes } from "@/modules/cartoes/server";
import type { Cartao } from "@/modules/cartoes";
import { cn } from "@/shared/utils";

export const metadata = { title: "Cartões · FinView" };

export default function CartoesPage() {
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">Cartões</h1>
        <Link
          href="/cartoes/novo"
          className="flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          <Plus className="size-4" />
          Novo cartão
        </Link>
      </div>
      <Suspense fallback={<Skeleton className="h-64 rounded-lg" aria-busy aria-label="Carregando" />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  await connection();
  const cartoes = await listarCartoes({ incluirArquivados: true });
  const ativos = cartoes.filter((c) => !c.arquivado);
  const arquivados = cartoes.filter((c) => c.arquivado);

  if (cartoes.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 border-y py-10">
        <CreditCard className="size-5 text-muted-foreground" />
        <p className="font-semibold">Nenhum cartão cadastrado</p>
        <p className="max-w-md text-sm text-muted-foreground">
          Cadastre seus cartões de crédito com o dia de fechamento e de vencimento. Os gastos no cartão entram na fatura do
          mês certo, e a fatura aparece no início como uma conta só, sem contar o mesmo dinheiro duas vezes.
        </p>
        <Link
          href="/cartoes/novo"
          className="mt-2 flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground"
        >
          <Plus className="size-4" />
          Cadastrar cartão
        </Link>
      </div>
    );
  }

  return (
    <>
      {ativos.length > 0 ? (
        <Lista cartoes={ativos} />
      ) : (
        <p className="border-y py-10 text-sm text-muted-foreground">Nenhum cartão ativo. Cadastre um ou reative um arquivado.</p>
      )}

      {arquivados.length > 0 && (
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
            <ChevronDown className="size-3.5 -rotate-90 transition-transform group-open:rotate-0" />
            <span>
              <span className="font-medium text-foreground">Arquivados</span> · {arquivados.length}
            </span>
          </summary>
          <div className="mt-3">
            <Lista cartoes={arquivados} />
          </div>
        </details>
      )}
    </>
  );
}

function Lista({ cartoes }: { cartoes: Cartao[] }) {
  return (
    <ul className="-mx-4 divide-y border-y bg-card md:mx-0 md:rounded-lg md:border">
      {cartoes.map((c) => (
        <li key={c.id}>
          <Link href={`/cartoes/${c.id}/editar`} className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50">
            <CreditCard className={cn("size-4 shrink-0", c.arquivado && "opacity-50")} style={{ color: c.cor }} />
            <span className="min-w-0 flex-1">
              <span className={cn("block truncate text-sm font-medium", c.arquivado && "text-muted-foreground")}>{c.nome}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                Fecha dia {c.diaFechamento} · vence dia {c.diaVencimento}
              </span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
