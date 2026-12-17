"use client";

import { useActionState } from "react";
import { executarAcao } from "./acoes";

type Props = {
  id: string;
  acao: "desligar_duas_etapas" | "encerrar_sessoes" | "bloquear" | "desbloquear" | "excluir_conta";
  titulo: string;
  explicacao: string;
  botao: string;
  /** Exclusão: pede para digitar o e-mail. */
  email?: string;
  perigosa?: boolean;
};

export function Acao({ id, acao, titulo, explicacao, botao, email, perigosa }: Props) {
  const [estado, enviar, enviando] = useActionState(executarAcao, {});
  return (
    <form action={enviar} className={perigosa ? "acao perigosa" : "acao"}>
      <h3>{titulo}</h3>
      <p className="apoio">{explicacao}</p>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="acao" value={acao} />
      <label>
        Motivo (fica na auditoria)
        <input name="motivo" required minLength={3} maxLength={300} placeholder="Ex.: pediu por e-mail em 17/12" />
      </label>
      {email !== undefined && (
        <label>
          <span>
            Digite <strong>{email}</strong> para confirmar
          </span>
          <input name="confirmacao" required autoComplete="off" />
        </label>
      )}
      {estado.mensagem && <p className="erro" role="alert">{estado.mensagem}</p>}
      <button type="submit" disabled={enviando} className={perigosa ? "perigo" : undefined}>
        {enviando ? "Aguarde…" : botao}
      </button>
    </form>
  );
}
