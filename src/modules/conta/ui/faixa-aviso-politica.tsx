"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { marcarPoliticaVista } from "../acoes";

export function FaixaAvisoPolitica({ data, mudanca }: { data: string; mudanca: string }) {
  const [fechado, setFechado] = useState(false);
  const [, iniciar] = useTransition();
  if (fechado) return null;

  function fechar() {
    setFechado(true);
    iniciar(async () => {
      const r = await marcarPoliticaVista();
      // Some da tela de qualquer jeito; se não gravou, volta a aparecer na próxima visita.
      if (!r.ok) toast.error("Não foi possível guardar que você viu o aviso.");
    });
  }

  return (
    <aside
      role="status"
      className="mb-6 flex items-start gap-3 rounded-lg border bg-card px-4 py-3 text-[13px] md:mb-8"
    >
      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <p>
          <strong className="font-semibold">Atualizamos a Política de Privacidade em {data}.</strong> {mudanca}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <Link href="/privacidade" className="font-medium underline underline-offset-4">
            Ler a Política
          </Link>
          <button type="button" onClick={fechar} className="font-medium text-muted-foreground hover:text-foreground">
            Entendi
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={fechar}
        aria-label="Fechar aviso"
        className="-mt-1 -mr-2 flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="size-4" />
      </button>
    </aside>
  );
}
