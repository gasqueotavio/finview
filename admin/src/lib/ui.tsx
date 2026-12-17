import { cn } from "cn";

// Peças visuais do FinView, copiadas para o painel (o painel é outro app e não importa da raiz):
// a marca (src/shared/componentes/marca.tsx), o botão e o campo (src/shared/ui, src/shared/componentes/campos.tsx).

export { cn };

/** Logotipo do FinView, com o selo "admin". */
export function Marca({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-[17px] font-semibold tracking-[-0.02em]", className)}>
      <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
        <rect width="20" height="20" rx="5" fill="currentColor" />
        <path d="M5 6.5h10M5 10h6" stroke="var(--background)" strokeWidth="1.8" strokeLinecap="round" />
        <path d="m11.8 13.6 1.6 1.5 2.6-3" fill="none" stroke="var(--background)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      finview
      <span className="rounded-[4px] border px-1.5 text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase">admin</span>
    </span>
  );
}

const botaoBase =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-transparent text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4";

const variantes = {
  principal: "bg-primary text-primary-foreground hover:bg-primary/80",
  contorno: "border-input bg-card hover:bg-muted",
  perigo: "bg-destructive/10 text-destructive hover:bg-destructive/20",
  fantasma: "text-muted-foreground hover:bg-muted hover:text-foreground",
} as const;

const tamanhos = { normal: "h-9 px-3", grande: "h-10 px-4" } as const;

export function estiloBotao(variante: keyof typeof variantes = "principal", tamanho: keyof typeof tamanhos = "normal", className?: string) {
  return cn(botaoBase, variantes[variante], tamanhos[tamanho], className);
}

export function Botao({
  variante,
  tamanho,
  className,
  ...props
}: React.ComponentProps<"button"> & { variante?: keyof typeof variantes; tamanho?: keyof typeof tamanhos }) {
  return <button className={estiloBotao(variante, tamanho, className)} {...props} />;
}

// 16px no celular evita o zoom automático do iOS ao focar o campo.
export const estiloCampo =
  "h-10 w-full min-w-0 rounded-md border border-input bg-card px-3 text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-foreground/60 focus-visible:ring-3 focus-visible:ring-foreground/10 aria-invalid:border-destructive md:text-sm";

export function Campo({ rotulo, htmlFor, children }: { rotulo: React.ReactNode; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-[13px] font-medium">
        {rotulo}
      </label>
      {children}
    </div>
  );
}

/** Aviso em linha, como os do FinView (borda à esquerda). */
export function Aviso({ tipo = "info", children }: { tipo?: "info" | "erro" | "sucesso"; children: React.ReactNode }) {
  return (
    <p
      role={tipo === "erro" ? "alert" : "status"}
      className={cn(
        "border-l-2 py-0.5 pl-3 text-sm leading-relaxed",
        tipo === "erro" && "border-critico text-critico",
        tipo === "sucesso" && "border-sucesso text-sucesso",
        tipo === "info" && "border-border text-muted-foreground",
      )}
    >
      {children}
    </p>
  );
}

/** Título da página, como o Cabecalho do FinView. */
export function Titulo({ children, subtitulo }: { children: React.ReactNode; subtitulo?: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl leading-tight font-semibold tracking-[-0.02em]">{children}</h1>
      {subtitulo && <p className="mt-1.5 max-w-prose text-sm text-muted-foreground">{subtitulo}</p>}
    </div>
  );
}

/** Título de seção em versalete, como os rótulos do FinView. */
export function Secao({ titulo, detalhe, children }: { titulo: string; detalhe?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="rotulo">{titulo}</h2>
        {detalhe && <span className="text-xs text-muted-foreground">{detalhe}</span>}
      </div>
      {children}
    </section>
  );
}

/** Tabela no cartão com linhas finas. `alerta` nas <tr> pinta a linha. */
export function Tabela({ colunas, vazia, children }: { colunas: string[]; vazia?: string | false; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full text-[13px]">
        <thead>
          <tr className="border-b">
            {colunas.map((c) => (
              <th key={c} className="rotulo px-3 py-2.5 text-left whitespace-nowrap">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y [&_td]:px-3 [&_td]:py-2.5 [&_td]:align-top [&_tr.alerta]:bg-critico-suave">
          {children}
          {vazia && (
            <tr>
              <td colSpan={colunas.length} className="text-muted-foreground">
                {vazia}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function Selo({ tipo = "neutro", children }: { tipo?: "neutro" | "critico" | "sucesso"; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[4px] border px-1.5 text-[11px] leading-[18px] font-medium whitespace-nowrap",
        tipo === "neutro" && "text-muted-foreground",
        tipo === "critico" && "border-critico/30 bg-critico-suave text-critico",
        tipo === "sucesso" && "border-sucesso/30 text-sucesso",
      )}
    >
      {children}
    </span>
  );
}
