"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { MailCheck } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { useCaptcha } from "@/shared/componentes/captcha";
import { cn } from "@/shared/utils";
import { cadastrar, type EstadoForm } from "../acoes";
import { MENSAGEM_ACEITE } from "../validacoes";
import { BotaoGoogle, Divisor } from "./botao-google";
import { Campo } from "./campo";

const estadoInicial: EstadoForm = {};

/**
 * Cadastro com e-mail ou Google. Os dois exigem marcar o aceite dos Termos de Uso e da
 * Política de Privacidade (o servidor confere de novo no cadastro por e-mail; quem entra
 * pelo Google confirma o aceite nas boas-vindas, antes de usar o app).
 */
export function CadastroForm() {
  const [estado, acao, pendente] = useActionState(cadastrar, estadoInicial);
  const captcha = useCaptcha(estado);
  const [aceito, setAceito] = useState(false);
  const [cobrarAceite, setCobrarAceite] = useState(false);
  const caixa = useRef<HTMLInputElement>(null);

  if (estado.sucesso) {
    return (
      <div aria-live="polite" className="flex flex-col gap-2 border-y py-6">
        <p className="flex items-center gap-2 font-semibold">
          <MailCheck className="size-4 text-sucesso" />
          Confira seu e-mail
        </p>
        <p className="text-sm text-muted-foreground">{estado.mensagem}</p>
      </div>
    );
  }

  function exigirAceite() {
    if (aceito) return true;
    setCobrarAceite(true);
    caixa.current?.focus();
    caixa.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    return false;
  }

  const erroAceite = (cobrarAceite && !aceito) || (!aceito && estado.erros?.aceite) ? MENSAGEM_ACEITE : undefined;

  return (
    <>
      <BotaoGoogle podeContinuar={exigirAceite} />
      <Divisor />
      <form action={acao} onSubmit={(e) => !exigirAceite() && e.preventDefault()} className="flex flex-col gap-4">
        <Campo nome="email" rotulo="E-mail" tipo="email" autoComplete="email" erros={estado.erros?.email} />
        <Campo nome="senha" rotulo="Senha" tipo="password" autoComplete="new-password" erros={estado.erros?.senha} />
        <Campo
          nome="confirmacao"
          rotulo="Confirme a senha"
          tipo="password"
          autoComplete="new-password"
          erros={estado.erros?.confirmacao}
        />
        <p className="text-xs text-muted-foreground">Mínimo de 10 caracteres, com maiúscula, minúscula, número e símbolo.</p>

        <div className="flex flex-col gap-1.5">
          <label
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-md border bg-card p-3 text-[13px] leading-relaxed transition-colors",
              erroAceite ? "border-critico" : "has-[:checked]:border-foreground/40",
            )}
          >
            <input
              ref={caixa}
              type="checkbox"
              name="aceite"
              checked={aceito}
              onChange={(e) => {
                setAceito(e.target.checked);
                if (e.target.checked) setCobrarAceite(false);
              }}
              aria-invalid={Boolean(erroAceite)}
              aria-describedby={erroAceite ? "erro-aceite" : undefined}
              className="mt-0.5 size-4 shrink-0 accent-foreground"
            />
            <span>
              Li e aceito os{" "}
              <Link href="/termos" target="_blank" className="font-medium underline underline-offset-4">
                Termos de Uso
              </Link>{" "}
              e a{" "}
              <Link href="/privacidade" target="_blank" className="font-medium underline underline-offset-4">
                Política de Privacidade
              </Link>
              , incluindo o tratamento dos meus dados financeiros conforme a LGPD.
            </span>
          </label>
          {erroAceite && (
            <p id="erro-aceite" aria-live="polite" className="text-xs text-critico">
              {erroAceite}
            </p>
          )}
        </div>

        {captcha.campo}
        {estado.mensagem && (
          <p aria-live="polite" className="text-sm text-critico">
            {estado.mensagem}
          </p>
        )}
        <Button size="lg" disabled={pendente || !captcha.pronto} className="mt-1 h-10 rounded-md text-sm">
          {pendente ? "Criando conta…" : captcha.pronto ? "Criar conta" : "Verificando…"}
        </Button>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          Já tem conta?{" "}
          <Link href="/login" className="font-medium text-foreground underline underline-offset-4">
            Entrar
          </Link>
        </p>
      </form>
    </>
  );
}
