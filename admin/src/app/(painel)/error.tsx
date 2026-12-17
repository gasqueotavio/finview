"use client";

import { Botao, estiloBotao } from "@/lib/ui";

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="max-w-md">
      <h1 className="text-2xl font-semibold tracking-[-0.02em]">Não foi possível carregar</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">O banco recusou ou não respondeu. Se a sessão acabou, entre de novo.</p>
      <div className="mt-5 flex gap-2">
        <Botao onClick={reset}>Tentar de novo</Botao>
        <a href="/entrar?motivo=expirou" className={estiloBotao("contorno")}>
          Entrar de novo
        </a>
      </div>
    </section>
  );
}
