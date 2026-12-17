"use client";

import { useActionState } from "react";
import { Botao, Campo, cn, estiloCampo } from "@/lib/ui";
import { verificarCodigo } from "../acoes";

export function FormCodigo() {
  const [estado, acao, enviando] = useActionState(verificarCodigo, {});
  return (
    <form action={acao} className="flex flex-col gap-4">
      <Campo rotulo="Código do app autenticador" htmlFor="codigo">
        <input
          id="codigo"
          name="codigo"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]*"
          maxLength={7}
          placeholder="000000"
          required
          autoFocus
          className={cn(estiloCampo, "dinheiro tracking-[0.2em]")}
        />
      </Campo>
      {estado.mensagem && (
        <p aria-live="polite" className="text-sm text-critico">
          {estado.mensagem}
        </p>
      )}
      <Botao tamanho="grande" disabled={enviando}>
        {enviando ? "Conferindo…" : "Entrar no painel"}
      </Botao>
    </form>
  );
}
