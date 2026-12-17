"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ArrowRight, CalendarClock, CreditCard, History, House, LogOut, Menu, Plus, Receipt, Repeat, Tags, UserRound, Wallet, type LucideIcon } from "lucide-react";
import { Painel } from "@/shared/componentes/painel";
import { cn } from "@/shared/utils";

const ITENS: { href: string; rotulo: string; Icone: LucideIcon }[] = [
  { href: "/dashboard", rotulo: "Início", Icone: House },
  { href: "/compromissos", rotulo: "Compromissos", Icone: CalendarClock },
  { href: "/renda", rotulo: "Renda", Icone: Wallet },
  { href: "/lancamentos", rotulo: "Histórico", Icone: History },
  { href: "/cartoes", rotulo: "Cartões", Icone: CreditCard },
  { href: "/categorias", rotulo: "Categorias", Icone: Tags },
  { href: "/conta", rotulo: "Minha conta", Icone: UserRound },
];

function ativo(pathname: string, href: string) {
  return pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`) && !/\/nov[oa]$/.test(pathname));
}

export function NavegacaoLateral() {
  const [adicionando, setAdicionando] = useState(false);

  // Atalho "N" abre o "Adicionar" (fora de campos de texto, sem modificadores).
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      const alvo = e.target as HTMLElement;
      // O preenchimento automático do navegador dispara keydown sem `key`.
      if (typeof e.key !== "string" || e.key.toLowerCase() !== "n" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (alvo.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(alvo.tagName)) return;
      e.preventDefault();
      setAdicionando(true);
    }
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setAdicionando(true)}
        aria-keyshortcuts="n"
        className="mb-5 flex h-9 w-full items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
      >
        <Plus className="size-4" />
        Adicionar
        <kbd aria-hidden className="ml-auto font-mono text-[11px] opacity-60">N</kbd>
      </button>
      <nav className="flex flex-col gap-0.5">
        {ITENS.map((item) => (
          <Suspense key={item.href} fallback={<ItemLateral item={item} ativo={false} />}>
            <ComPathname>{(pathname) => <ItemLateral item={item} ativo={ativo(pathname, item.href)} />}</ComPathname>
          </Suspense>
        ))}
      </nav>
      <PainelAdicionar aberto={adicionando} aoMudar={setAdicionando} />
    </>
  );
}

// Celular: os itens que não cabem na barra de baixo ficam no "Mais".
const NA_BARRA = ["/dashboard", "/compromissos", "/lancamentos"];
const NO_MAIS = ITENS.filter((i) => !NA_BARRA.includes(i.href));

export function NavegacaoInferior({ acaoSair }: { acaoSair: () => Promise<void> }) {
  const [adicionando, setAdicionando] = useState(false);
  const [vendoMais, setVendoMais] = useState(false);
  const [inicio, compromissos, historico] = NA_BARRA.map((href) => ITENS.find((i) => i.href === href)!);

  const item = (i: (typeof ITENS)[number]) => (
    <Suspense fallback={<ItemInferior item={i} ativo={false} />}>
      <ComPathname>{(pathname) => <ItemInferior item={i} ativo={ativo(pathname, i.href)} />}</ComPathname>
    </Suspense>
  );

  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="mx-auto grid h-16 max-w-md grid-cols-5">
          {item(inicio)}
          {item(compromissos)}
          <button
            type="button"
            onClick={() => setAdicionando(true)}
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-foreground"
          >
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Plus className="size-4" strokeWidth={2.4} />
            </span>
            Adicionar
          </button>
          {item(historico)}
          <Suspense fallback={<BotaoMais ativo={false} aoClicar={() => setVendoMais(true)} />}>
            <ComPathname>
              {(pathname) => (
                <BotaoMais ativo={NO_MAIS.some((i) => ativo(pathname, i.href))} aoClicar={() => setVendoMais(true)} />
              )}
            </ComPathname>
          </Suspense>
        </div>
      </nav>
      <PainelAdicionar aberto={adicionando} aoMudar={setAdicionando} />
      <Painel aberto={vendoMais} aoMudar={setVendoMais} titulo="Mais">
        <div className="divide-y overflow-hidden rounded-lg border">
          {NO_MAIS.map(({ href, rotulo, Icone }) => (
            <Link
              key={href}
              href={href}
              onClick={() => setVendoMais(false)}
              className="flex items-center gap-3.5 bg-card px-4 py-3.5 text-sm font-medium transition-colors hover:bg-muted/60"
            >
              <Icone className="size-[18px] shrink-0 text-muted-foreground" />
              <span className="flex-1">{rotulo}</span>
              <ArrowRight className="size-4 text-muted-foreground" />
            </Link>
          ))}
        </div>
        <form action={acaoSair} className="mt-3">
          <button className="flex h-11 w-full items-center gap-3.5 rounded-lg px-4 text-sm text-muted-foreground transition-colors hover:bg-muted">
            <LogOut className="size-[18px]" />
            Sair
          </button>
        </form>
      </Painel>
    </>
  );
}

function BotaoMais({ ativo, aoClicar }: { ativo: boolean; aoClicar: () => void }) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      className={cn(
        "flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors",
        ativo && "text-foreground",
      )}
    >
      <Menu className="size-5" strokeWidth={ativo ? 2.2 : 1.8} />
      Mais
    </button>
  );
}

// Ler a URL atual é dado de requisição: fica isolado atrás de <Suspense> para não travar a página.
function ComPathname({ children }: { children: (pathname: string) => React.ReactNode }) {
  return children(usePathname());
}

function ItemLateral({ item: { href, rotulo, Icone }, ativo }: { item: (typeof ITENS)[number]; ativo: boolean }) {
  return (
    <Link
      href={href}
      className={cn(
        "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
        ativo && "bg-sidebar-accent font-medium text-foreground",
      )}
    >
      <Icone className="size-4" />
      {rotulo}
    </Link>
  );
}

function ItemInferior({ item: { href, rotulo, Icone }, ativo }: { item: (typeof ITENS)[number]; ativo: boolean }) {
  return (
    <Link
      href={href}
      className={cn(
        "flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors",
        ativo && "text-foreground",
      )}
    >
      <Icone className="size-5" strokeWidth={ativo ? 2.2 : 1.8} />
      {rotulo}
    </Link>
  );
}

function PainelAdicionar({ aberto, aoMudar }: { aberto: boolean; aoMudar: (v: boolean) => void }) {
  const opcoes = [
    {
      href: "/lancamentos/novo",
      Icone: Receipt,
      titulo: "Gasto avulso",
      descricao: "Uma compra ou conta que não se repete",
    },
    {
      href: "/compromissos/novo",
      Icone: Repeat,
      titulo: "Conta recorrente ou parcelada",
      descricao: "Aluguel, plano de saúde, financiamento, IPVA…",
    },
    {
      href: "/renda/nova",
      Icone: Wallet,
      titulo: "Renda",
      descricao: "Salário, freela, 13º… o que entra no mês",
    },
  ];

  return (
    <Painel aberto={aberto} aoMudar={aoMudar} titulo="O que você quer adicionar?">
      <div className="divide-y overflow-hidden rounded-lg border">
        {opcoes.map(({ href, Icone, titulo, descricao }) => (
          <Link
            key={href}
            href={href}
            onClick={() => aoMudar(false)}
            className="group flex items-center gap-3.5 bg-card px-4 py-3.5 transition-colors hover:bg-muted/60"
          >
            <Icone className="size-[18px] shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{titulo}</span>
              <span className="block text-[13px] text-muted-foreground">{descricao}</span>
            </span>
            <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
    </Painel>
  );
}
