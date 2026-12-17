"use client";

import { useActionState } from "react";
import { Botao, Campo, cn, estiloCampo } from "@/lib/ui";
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
    <form action={enviar} className={cn("flex flex-col gap-3 rounded-lg border bg-card p-4", perigosa && "border-critico/30")}>
      <div>
        <h3 className="text-sm font-semibold">{titulo}</h3>
        <p className="mt-1 text-[13px] text-muted-foreground">{explicacao}</p>
      </div>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="acao" value={acao} />
      <Campo rotulo="Motivo (fica na auditoria)" htmlFor={`motivo-${acao}`}>
        <input
          id={`motivo-${acao}`}
          name="motivo"
          required
          minLength={3}
          maxLength={300}
          placeholder="Ex.: pediu por e-mail em 17/12"
          className={estiloCampo}
        />
      </Campo>
      {email !== undefined && (
        <Campo
          rotulo={
            <>
              Digite <span className="font-semibold">{email}</span> para confirmar
            </>
          }
          htmlFor={`confirmacao-${acao}`}
        >
          <input id={`confirmacao-${acao}`} name="confirmacao" required autoComplete="off" className={estiloCampo} />
        </Campo>
      )}
      {estado.mensagem && (
        <p aria-live="polite" className="text-sm text-critico">
          {estado.mensagem}
        </p>
      )}
      <Botao variante={perigosa ? "perigo" : "contorno"} disabled={enviando} className="self-start">
        {enviando ? "Aguarde…" : botao}
      </Botao>
    </form>
  );
}
