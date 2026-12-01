"use client";

import Link from "next/link";
import { useActionState } from "react";
import { MailCheck } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { useCaptcha } from "@/shared/componentes/captcha";
import { cadastrar, type EstadoForm } from "../acoes";
import { Campo } from "./campo";

const estadoInicial: EstadoForm = {};

export function CadastroForm() {
  const [estado, acao, pendente] = useActionState(cadastrar, estadoInicial);
  const captcha = useCaptcha(estado);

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

  return (
    <form action={acao} className="flex flex-col gap-4">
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
  );
}
