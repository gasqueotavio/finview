"use client";

import { cn } from "@/shared/utils";

// Peças visuais repetidas nos passos das boas-vindas.

/** Entrada com atraso: os itens de um passo aparecem um depois do outro. */
export function Surge({
  ordem = 0,
  como = "div",
  className,
  children,
}: {
  /** Posição na sequência (cada uma atrasa 70 ms). */
  ordem?: number;
  como?: "div" | "li" | "p" | "section";
  className?: string;
  children: React.ReactNode;
}) {
  const Tag = como;
  return (
    <Tag
      style={{ animationDelay: `${120 + ordem * 70}ms` }}
      className={cn(
        "animate-in fade-in slide-in-from-bottom-3 fill-mode-both duration-500 ease-out motion-reduce:animate-none",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** Título do passo: rótulo pequeno, pergunta grande e uma linha de apoio. */
export function TituloPasso({ rotulo, titulo, descricao }: { rotulo: string; titulo: React.ReactNode; descricao?: React.ReactNode }) {
  return (
    <header className="flex flex-col gap-2">
      <Surge>
        <p className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">{rotulo}</p>
      </Surge>
      <Surge ordem={1}>
        <h1 className="text-[28px] leading-[1.1] font-semibold tracking-[-0.03em] text-balance md:text-[34px]">{titulo}</h1>
      </Surge>
      {descricao && (
        <Surge ordem={2}>
          <p className="max-w-prose text-[15px] text-pretty text-muted-foreground">{descricao}</p>
        </Surge>
      )}
    </header>
  );
}

/** Botão-pílula das sugestões rápidas ("Salário", "Aluguel"...). */
export function Sugestao({
  children,
  ativa,
  onClick,
}: {
  children: React.ReactNode;
  /** Já adicionada: fica marcada e não repete. */
  ativa?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={ativa}
      aria-pressed={ativa}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border bg-card px-3 text-[13px] font-medium transition-[background-color,border-color,transform] active:scale-[0.97]",
        ativa ? "border-foreground/30 bg-muted text-muted-foreground" : "hover:border-foreground/40 hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

/**
 * O que a pessoa já tinha cadastrado, só para ver: as boas-vindas não alteram nem apagam
 * nada disso (editar continua nas telas de Renda e Compromissos).
 */
export function JaCadastrados({
  titulo,
  itens,
}: {
  titulo: string;
  itens: { descricao: string; detalhe: string; valor: React.ReactNode }[];
}) {
  if (itens.length === 0) return null;
  return (
    <Surge ordem={3} className="flex flex-col gap-2 rounded-lg border border-dashed p-4">
      <p className="flex items-center justify-between gap-2 text-[13px]">
        <span className="font-medium">{titulo}</span>
        <span className="text-muted-foreground">Continuam como estão</span>
      </p>
      <ul className="flex flex-col gap-1.5">
        {itens.map((i, n) => (
          <li key={`${i.descricao}-${n}`} className="flex items-baseline justify-between gap-3 text-sm">
            <span className="flex min-w-0 flex-col">
              <span className="truncate">{i.descricao}</span>
              <span className="text-xs text-muted-foreground">{i.detalhe}</span>
            </span>
            <span className="shrink-0 text-muted-foreground">{i.valor}</span>
          </li>
        ))}
      </ul>
    </Surge>
  );
}
