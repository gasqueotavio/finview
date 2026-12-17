"use client";

import { useActionState } from "react";
import { useCaptcha } from "@/lib/captcha";
import { entrar } from "./acoes";

export function FormEntrar() {
  const [estado, acao, enviando] = useActionState(entrar, {});
  const { campo, pronto } = useCaptcha(estado.tentativa);
  return (
    <form action={acao} className="formulario">
      <label>
        E-mail
        <input name="email" type="email" autoComplete="username" required autoFocus />
      </label>
      <label>
        Senha
        <input name="senha" type="password" autoComplete="current-password" required />
      </label>
      {campo}
      {estado.mensagem && <p className="erro" role="alert">{estado.mensagem}</p>}
      <button type="submit" disabled={enviando || !pronto}>
        {enviando ? "Entrando…" : "Continuar"}
      </button>
    </form>
  );
}
