"use client";

import { useActionState, useState } from "react";
import { Campo, GrupoFormulario, Interruptor, RodapeFormulario, estiloInput } from "@/shared/componentes/campos";
import { CampoValor } from "@/shared/componentes/campo-valor";
import { CampoData } from "@/shared/componentes/campo-data";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { criarRenda, type EstadoRenda } from "../acoes";

const estadoInicial: EstadoRenda = {};

export function FormRenda({ hoje }: { hoje: string }) {
  const [estado, acao, pendente] = useActionState(criarRenda, estadoInicial);
  const v = estado.valores;
  const erro = (campo: string) => estado.erros?.[campo]?.[0];

  const [recorrente, setRecorrente] = useState(v ? v.recorrente === "on" : true);
  const [data, setData] = useState(v?.data ?? hoje);
  // Avulso: data de hoje ou antes = já entrou; depois de hoje = ainda vai entrar (até a pessoa escolher).
  const [jaRecebido, setJaRecebido] = useState(v ? v.jaRecebido === "on" : true);
  const [escolhaManual, setEscolhaManual] = useState(Boolean(v));

  function mudarData(nova: string) {
    setData(nova);
    if (!escolhaManual && nova) setJaRecebido(nova <= hoje);
  }

  const dia = Number(data.slice(8, 10));

  return (
    <form action={acao} className="flex flex-col">
      <GrupoFormulario titulo="Valor">
        <CampoValor
          id="valor"
          name="valor"
          rotulo={recorrente ? "Quanto entra por mês?" : "Quanto entrou?"}
          defaultValue={v?.valor}
          erro={erro("valor")}
          autoFocus
        />
        <Interruptor
          name="recorrente"
          checked={recorrente}
          onCheckedChange={setRecorrente}
          titulo="Todo mês"
          descricao={
            recorrente
              ? "Salário, aluguel recebido, pensão… entra em todos os meses."
              : "Uma vez só: 13º, freela, restituição do IR."
          }
        />
        {recorrente ? (
          <Interruptor
            name="valorVariavel"
            defaultChecked={v?.valorVariavel === "on"}
            titulo="O valor muda de um mês para o outro"
            descricao="Comissão, hora extra, bico. O valor vira uma estimativa até você confirmar quanto entrou."
          />
        ) : (
          <Interruptor
            name="jaRecebido"
            checked={jaRecebido}
            onCheckedChange={(marcado) => {
              setJaRecebido(marcado);
              setEscolhaManual(true);
            }}
            titulo="Já recebi"
            descricao="Desligue para registrar algo que ainda vai entrar."
          />
        )}
      </GrupoFormulario>

      <GrupoFormulario titulo="Detalhes">
        <Campo rotulo="Descrição" htmlFor="descricao" erro={erro("descricao")}>
          <Input
            id="descricao"
            name="descricao"
            required
            maxLength={120}
            defaultValue={v?.descricao ?? ""}
            placeholder={recorrente ? "Ex.: Salário" : "Ex.: 13º salário"}
            aria-invalid={Boolean(erro("descricao"))}
            className={estiloInput}
          />
        </Campo>
        <Campo
          rotulo={recorrente ? "Próximo recebimento" : "Data"}
          htmlFor="data"
          erro={erro("data")}
          ajuda={
            recorrente && dia
              ? dia > 28
                ? `Todo dia ${dia}. Nos meses mais curtos, no último dia do mês.`
                : `Todo dia ${dia}, a partir deste mês.`
              : undefined
          }
        >
          <CampoData id="data" name="data" value={data} onChange={mudarData} invalido={Boolean(erro("data"))} />
        </Campo>
      </GrupoFormulario>

      {estado.mensagem && (
        <p aria-live="polite" className="text-sm text-critico">
          {estado.mensagem}
        </p>
      )}

      <RodapeFormulario>
        <Button size="lg" disabled={pendente} className="h-11 w-full rounded-md px-5 text-sm md:h-10 md:w-auto">
          {pendente ? "Salvando…" : "Salvar renda"}
        </Button>
      </RodapeFormulario>
    </form>
  );
}
