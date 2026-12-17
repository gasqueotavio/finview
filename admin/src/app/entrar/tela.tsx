import { Marca } from "@/lib/ui";

/** Moldura das telas de entrada, como a do login do FinView. */
export function TelaEntrada({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-1 flex-col px-5 py-6 md:px-10">
      <Marca />
      <div className="mx-auto flex w-full max-w-[360px] flex-1 flex-col justify-center py-12">{children}</div>
      <p className="text-xs text-muted-foreground">Acesso restrito. Cada ação feita aqui fica registrada.</p>
    </main>
  );
}
