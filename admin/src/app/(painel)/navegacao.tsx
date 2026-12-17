"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITENS = [
  { href: "/", nome: "Visão geral" },
  { href: "/contas", nome: "Contas" },
  { href: "/seguranca", nome: "Segurança" },
  { href: "/auditoria", nome: "Auditoria" },
  { href: "/saude", nome: "Saúde" },
];

export function Navegacao() {
  const caminho = usePathname();
  return (
    <nav aria-label="Seções">
      {ITENS.map((i) => {
        const ativo = i.href === "/" ? caminho === "/" : caminho.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={ativo ? "page" : undefined}>
            {i.nome}
          </Link>
        );
      })}
    </nav>
  );
}
