import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { AmostraCategoria } from "@/shared/componentes/icones";
import { Skeleton } from "@/shared/ui/skeleton";
import { listarCategorias } from "@/modules/categorias/server";
import type { Categoria } from "@/modules/categorias";
import { cn } from "@/shared/utils";

export const metadata = { title: "Categorias · FinView" };

export default function CategoriasPage() {
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">Categorias</h1>
        <Link
          href="/categorias/nova"
          className="flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          <Plus className="size-4" />
          Nova categoria
        </Link>
      </div>
      <Suspense fallback={<Skeleton className="h-96 rounded-lg" aria-busy aria-label="Carregando" />}>
        <Conteudo />
      </Suspense>
    </div>
  );
}

async function Conteudo() {
  await connection();
  const categorias = await listarCategorias({ incluirArquivadas: true });
  const ativas = categorias.filter((c) => !c.arquivada);
  const arquivadas = categorias.filter((c) => c.arquivada);

  return (
    <>
      {ativas.length > 0 ? (
        <Lista categorias={ativas} />
      ) : (
        <p className="border-y py-10 text-sm text-muted-foreground">Nenhuma categoria ativa. Crie uma ou reative uma arquivada.</p>
      )}

      <p className="text-[13px] text-muted-foreground">
        Não usa mais uma categoria? Arquive: ela sai das opções e as contas antigas continuam com ela.
      </p>

      {arquivadas.length > 0 && (
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
            <ChevronDown className="size-3.5 -rotate-90 transition-transform group-open:rotate-0" />
            <span>
              <span className="font-medium text-foreground">Arquivadas</span> · {arquivadas.length}
            </span>
          </summary>
          <div className="mt-3">
            <Lista categorias={arquivadas} />
          </div>
        </details>
      )}
    </>
  );
}

function Lista({ categorias }: { categorias: Categoria[] }) {
  return (
    <ul className="-mx-4 divide-y border-y bg-card md:mx-0 md:rounded-lg md:border">
      {categorias.map((c) => (
        <li key={c.id}>
          <Link
            href={`/categorias/${c.id}/editar`}
            className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
          >
            <AmostraCategoria cor={c.cor} className={cn("size-3", c.arquivada && "opacity-50")} />
            <span className={cn("min-w-0 flex-1 truncate text-sm font-medium", c.arquivada && "text-muted-foreground")}>
              {c.nome}
            </span>
            {c.chave === null && <span className="shrink-0 text-xs text-muted-foreground">criada por você</span>}
            <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
