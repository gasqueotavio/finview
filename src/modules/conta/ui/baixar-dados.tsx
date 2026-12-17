"use client";

import { useActionState, useState } from "react";
import { Download } from "lucide-react";
import { Painel } from "@/shared/componentes/painel";
import { Button } from "@/shared/ui/button";
import { liberarExportacao, type EstadoExportacao } from "../acoes";
import { useConfirmarIdentidade, type PropsConfirmacao } from "./confirmar-identidade";

const estadoInicial: EstadoExportacao = {};

export function BaixarDados(confirmacao: PropsConfirmacao) {
  const [aberto, setAberto] = useState(false);

  return (
    <>
      <Button type="button" variant="outline" className="h-9 w-fit gap-2 rounded-md bg-card px-3" onClick={() => setAberto(true)}>
        <Download className="size-4" />
        Baixar meus dados (JSON)
      </Button>

      <Painel aberto={aberto} aoMudar={setAberto} titulo="Baixar seus dados">
        <Formulario confirmacao={confirmacao} aoFechar={() => setAberto(false)} />
      </Painel>
    </>
  );
}

function Formulario({ confirmacao, aoFechar }: { confirmacao: PropsConfirmacao; aoFechar: () => void }) {
  const [estado, acao, pendente] = useActionState(async (anterior: EstadoExportacao, formData: FormData) => {
    const resposta = await liberarExportacao(anterior, formData);
    if (resposta.liberado) {
      // A resposta é um anexo: o navegador baixa o arquivo e continua nesta página.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/conta/exportar");
      aoFechar();
    }
    return resposta;
  }, estadoInicial);
  const identidade = useConfirmarIdentidade(confirmacao, estado);

  return (
    <form action={acao} className="flex flex-col gap-4">
      <p className="text-sm">
        O arquivo traz tudo o que você cadastrou, sem criptografia. Guarde-o num lugar seguro e não o baixe em computador de
        outra pessoa.
      </p>
      {identidade.campo}
      {estado.mensagem && (
        <p aria-live="polite" className="text-sm text-critico">
          {estado.mensagem}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" size="lg" variant="outline" className="h-11 rounded-md text-sm" onClick={aoFechar}>
          Voltar
        </Button>
        <Button size="lg" disabled={pendente || !identidade.pronto} className="h-11 rounded-md text-sm">
          {pendente ? "Conferindo…" : "Baixar"}
        </Button>
      </div>
    </form>
  );
}
