"use client";

import { useActionState } from "react";
import { verificarCodigo } from "../acoes";

export function FormCodigo() {
  const [estado, acao, enviando] = useActionState(verificarCodigo, {});
  return (
    <form action={acao} className="formulario">
      <label>
        Código do app autenticador
        <input
          name="codigo"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}"
          maxLength={7}
          required
          autoFocus
          className="codigo"
        />
      </label>
      {estado.mensagem && <p className="erro" role="alert">{estado.mensagem}</p>}
      <button type="submit" disabled={enviando}>
        {enviando ? "Conferindo…" : "Entrar no painel"}
      </button>
    </form>
  );
}
