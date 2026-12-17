"use client";

import { useActionState, useState } from "react";
import { CampoCodigo } from "@/modules/conta/ui/campo-codigo";
import { Campo, estiloInput } from "@/shared/componentes/campos";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { cn } from "@/shared/utils";
import { sair, usarRecuperacao, verificarCodigo, type EstadoForm } from "../acoes";

const estadoInicial: EstadoForm = {};

/** Segunda etapa do login: o código do app ou, sem o celular, o de recuperação. */
export function FormVerificar() {
  const [semCelular, setSemCelular] = useState(false);

  return (
    <>
      {semCelular ? <Recuperacao /> : <Codigo />}
      <div className="mt-5 flex flex-wrap justify-between gap-3 text-[13px] text-muted-foreground">
        <button
          type="button"
          onClick={() => setSemCelular(!semCelular)}
          className="underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          {semCelular ? "Usar o app autenticador" : "Estou sem o celular"}
        </button>
        <form action={sair}>
          <button className="underline-offset-4 transition-colors hover:text-foreground hover:underline">Sair</button>
        </form>
      </div>
    </>
  );
}

function Codigo() {
  const [estado, acao, pendente] = useActionState(verificarCodigo, estadoInicial);
  return (
    <form action={acao} className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">Abra o app autenticador no celular e digite o código do FinView.</p>
      <CampoCodigo id="codigo" autoFocus />
      <Mensagem texto={estado.mensagem} />
      <Button size="lg" disabled={pendente} className="h-10 rounded-md text-sm">
        {pendente ? "Conferindo…" : "Continuar"}
      </Button>
    </form>
  );
}

function Recuperacao() {
  const [estado, acao, pendente] = useActionState(usarRecuperacao, estadoInicial);
  return (
    <form action={acao} className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Digite o código que você guardou ao ativar. Ele desliga a verificação em duas etapas, para você ativar de novo no celular
        novo.
      </p>
      <Campo rotulo="Código de recuperação" htmlFor="recuperacao">
        <Input
          id="recuperacao"
          name="recuperacao"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={40}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          required
          autoFocus
          className={cn(estiloInput, "dinheiro")}
        />
      </Campo>
      <Mensagem texto={estado.mensagem} />
      <Button size="lg" disabled={pendente} className="h-10 rounded-md text-sm">
        {pendente ? "Conferindo…" : "Usar código de recuperação"}
      </Button>
    </form>
  );
}

function Mensagem({ texto }: { texto?: string }) {
  return texto ? (
    <p aria-live="polite" className="text-sm text-critico">
      {texto}
    </p>
  ) : null;
}
