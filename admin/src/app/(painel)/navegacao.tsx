"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, LayoutDashboard, ScrollText, ShieldAlert, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/ui";

const ITENS: { href: string; rotulo: string; Icone: LucideIcon }[] = [
  { href: "/", rotulo: "Visão geral", Icone: LayoutDashboard },
  { href: "/contas", rotulo: "Contas", Icone: Users },
  { href: "/seguranca", rotulo: "Segurança", Icone: ShieldAlert },
  { href: "/auditoria", rotulo: "Auditoria", Icone: ScrollText },
  { href: "/saude", rotulo: "Saúde", Icone: Activity },
];

const ativo = (caminho: string, href: string) => (href === "/" ? caminho === "/" : caminho === href || caminho.startsWith(`${href}/`));

/** Desktop: lista vertical, como a barra lateral do FinView. */
export function NavegacaoLateral() {
  const caminho = usePathname();
  return (
    <nav aria-label="Seções" className="flex flex-col gap-0.5">
      {ITENS.map(({ href, rotulo, Icone }) => (
        <Link
          key={href}
          href={href}
          aria-current={ativo(caminho, href) ? "page" : undefined}
          className={cn(
            "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
            ativo(caminho, href) && "bg-sidebar-accent font-medium text-foreground",
          )}
        >
          <Icone className="size-4" />
          {rotulo}
        </Link>
      ))}
    </nav>
  );
}

/** Celular: os mesmos itens numa faixa que rola de lado, logo abaixo da barra de cima. */
export function NavegacaoSuperior() {
  const caminho = usePathname();
  return (
    <nav aria-label="Seções" className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-2">
      {ITENS.map(({ href, rotulo, Icone }) => (
        <Link
          key={href}
          href={href}
          aria-current={ativo(caminho, href) ? "page" : undefined}
          className={cn(
            "flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[13px] text-muted-foreground transition-colors",
            ativo(caminho, href) && "bg-sidebar-accent font-medium text-foreground",
          )}
        >
          <Icone className="size-3.5" />
          {rotulo}
        </Link>
      ))}
    </nav>
  );
}
