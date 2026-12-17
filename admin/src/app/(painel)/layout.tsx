import Link from "next/link";
import { ArrowUpRight, LogOut } from "lucide-react";
import { exigirAdmin } from "@/lib/acesso";
import { Marca } from "@/lib/ui";
import { NavegacaoLateral, NavegacaoSuperior } from "./navegacao";

// Endereço do FinView, para voltar ao app (opcional).
const FINVIEW = process.env.NEXT_PUBLIC_FINVIEW_URL;

const itemRodape =
  "flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground";

export default async function Painel({ children }: { children: React.ReactNode }) {
  const { email } = await exigirAdmin();
  return (
    <div className="flex flex-1">
      {/* Desktop: barra lateral fixa, do mesmo tom do fundo (separada só por uma linha), como no FinView */}
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r bg-sidebar px-3 py-5 md:flex">
        <Link href="/" className="mb-6 px-2.5">
          <Marca />
        </Link>
        <NavegacaoLateral />
        <div className="mt-auto flex flex-col gap-0.5">
          <p className="truncate px-2.5 pb-2 text-xs text-muted-foreground" title={email}>
            {email}
          </p>
          {FINVIEW && (
            <a href={FINVIEW} className={itemRodape}>
              <ArrowUpRight className="size-4" />
              Abrir o FinView
            </a>
          )}
          <form action="/sair" method="post">
            <button className={itemRodape}>
              <LogOut className="size-4" />
              Sair
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Celular: barra superior enxuta e as seções logo abaixo */}
        <header className="sticky top-0 z-30 border-b bg-background/95 px-4 backdrop-blur md:hidden">
          <div className="flex h-12 items-center justify-between">
            <Link href="/">
              <Marca className="text-base" />
            </Link>
            <form action="/sair" method="post">
              <button
                aria-label="Sair"
                className="-mr-2 flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
              >
                <LogOut className="size-[18px]" />
              </button>
            </form>
          </div>
          <NavegacaoSuperior />
        </header>

        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pt-5 pb-10 md:px-10 md:pt-8">{children}</main>
      </div>
    </div>
  );
}
