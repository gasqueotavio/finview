"use client";

import { useTransition } from "react";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { useCaptcha } from "@/shared/componentes/captcha";
import { Campo, estiloInput } from "@/shared/componentes/campos";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import type { MetodoConfirmacao } from "../login-recente";
import { CampoCodigo } from "./campo-codigo";

export type PropsConfirmacao = {
  metodo: MetodoConfirmacao;
  googleRecente: boolean;
  pedeCodigo: boolean;
  /** Leva ao Google e volta para Minha conta (ação do módulo auth, passada pela página). */
  entrarDeNovo: () => Promise<void>;
};

/**
 * Pede a senha (ou o login de novo com o Google). Ponha `campo` dentro do <form> e só libere o
 * envio com `pronto`. Use num componente montado junto com o painel: o captcha só vale uma vez.
 */
export function useConfirmarIdentidade({ metodo, googleRecente, pedeCodigo, entrarDeNovo }: PropsConfirmacao, resposta: unknown) {
  const captcha = useCaptcha(resposta);
  const [saindo, iniciar] = useTransition();

  if (metodo === "google") {
    return {
      pronto: googleRecente,
      campo: googleRecente ? (
        <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
          <CircleCheck className="size-4 shrink-0" />
          Você acabou de entrar com o Google: identidade confirmada.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] text-muted-foreground">
            Para confirmar que é você, entre de novo com o Google. Você volta para esta página e tem 10 minutos para continuar.
          </p>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-10 rounded-md text-sm"
            disabled={saindo}
            onClick={() => iniciar(entrarDeNovo)}
          >
            {saindo ? "Redirecionando…" : "Entrar de novo com o Google"}
          </Button>
        </div>
      ),
    };
  }

  return {
    pronto: captcha.pronto,
    campo: (
      <>
        <Campo
          rotulo="Sua senha"
          htmlFor="senha-confirmacao"
          ajuda={
            <Link href="/esqueci-senha" className="underline-offset-4 hover:underline">
              Esqueci minha senha
            </Link>
          }
        >
          <Input id="senha-confirmacao" name="senha" type="password" autoComplete="current-password" required className={estiloInput} />
        </Campo>
        {pedeCodigo && <CampoCodigo id="codigo-confirmacao" />}
        {captcha.campo}
      </>
    ),
  };
}
