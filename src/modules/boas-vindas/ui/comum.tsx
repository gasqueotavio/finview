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
