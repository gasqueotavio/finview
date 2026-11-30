"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Campo, GrupoFormulario, Interruptor, RodapeFormulario, estiloInput } from "@/components/app/campos";
import { CampoValor } from "@/components/app/campo-valor";
import { Painel } from "@/components/app/painel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Renda } from "@/lib/dados/rendas";
import { editarRenda, encerrarRenda, excluirRenda, type EstadoRenda } from "../../actions";

const estadoInicial: EstadoRenda = {};

export function FormEditarRenda({ renda }: { renda: Renda }) {
  const [estado, acao, pendente] = useActionState(editarRenda, estadoInicial);
  const [confirmando, setConfirmando] = useState<"encerrar" | "excluir" | null>(null);
  const v = estado.valores;
  const erro = (campo: string) => estado.erros?.[campo]?.[0];
  const ativa = renda.encerradaEm === null;

  return (
    <>
      <form action={acao} className="flex flex-col">
        <input type="hidden" name="id" value={renda.id} />
        <fieldset disabled={!ativa} className="contents">
          <GrupoFormulario titulo="Valor">
            <CampoValor
              id="valor"
              name="valor"
              rotulo="Quanto entra por mês?"
              defaultValue={v?.valor ?? renda.valor.toFixed(2).replace(".", ",")}
              erro={erro("valor")}
            />
            <Interruptor
              name="valorVariavel"
              defaultChecked={v ? v.valorVariavel === "on" : renda.valorVariavel}
              titulo="O valor muda de um mês para o outro"
              descricao="Comissão, hora extra, bico. O valor vira uma estimativa até você confirmar quanto entrou."
            />
          </GrupoFormulario>

          <GrupoFormulario titulo="Detalhes">
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
              <Campo rotulo="Descrição" htmlFor="descricao" erro={erro("descricao")}>
                <Input
                  id="descricao"
                  name="descricao"
                  required
                  maxLength={120}
                  defaultValue={v?.descricao ?? renda.descricao}
                  aria-invalid={Boolean(erro("descricao"))}
                  className={estiloInput}
                />
              </Campo>
              <Campo rotulo="Dia do mês" htmlFor="dia" erro={erro("dia")}>
                <Input
                  id="dia"
                  name="dia"
                  required
                  inputMode="numeric"
                  min={1}
                  max={31}
                  type="number"
                  defaultValue={v?.dia ?? renda.dia}
                  aria-invalid={Boolean(erro("dia"))}
                  className={estiloInput}
                />
              </Campo>
            </div>
            <p className="text-xs text-muted-foreground">
              As mudanças valem a partir deste mês, para o que ainda não foi recebido. Os meses anteriores ficam como estão.
            </p>
          </GrupoFormulario>
        </fieldset>

        {/* Zona de perigo: separada do fluxo principal e com confirmação */}
        <GrupoFormulario titulo="Encerrar ou excluir" descricao="Trocou de emprego? Encerre para manter o histórico.">
          <div className="flex flex-wrap gap-2">
            {ativa && (
              <Button type="button" variant="outline" className="h-9 rounded-md" onClick={() => setConfirmando("encerrar")}>
                Encerrar renda
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              className="h-9 rounded-md border-critico/40 text-critico hover:bg-critico-suave hover:text-critico"
              onClick={() => setConfirmando("excluir")}
            >
              Excluir renda
            </Button>
          </div>
        </GrupoFormulario>

        {estado.mensagem && (
          <p aria-live="polite" className="text-sm text-critico">
            {estado.mensagem}
          </p>
        )}

        {ativa && (
          <RodapeFormulario>
            <Button size="lg" disabled={pendente} className="h-11 w-full rounded-md px-5 text-sm md:h-10 md:w-auto">
              {pendente ? "Salvando…" : "Salvar alterações"}
            </Button>
          </RodapeFormulario>
        )}
      </form>

      <Painel
        aberto={confirmando === "encerrar"}
        aoMudar={(aberto) => !aberto && setConfirmando(null)}
        titulo="Encerrar renda?"
        descricao={renda.descricao}
      >
        <form action={encerrarRenda} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={renda.id} />
          <p className="text-sm text-muted-foreground">
            Ela deixa de aparecer nos próximos meses. O que você já recebeu continua no histórico.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" size="lg" variant="outline" className="h-11 rounded-md text-sm" onClick={() => setConfirmando(null)}>
              Voltar
            </Button>
            <BotaoConfirmar rotulo="Encerrar" pendente="Encerrando…" />
          </div>
        </form>
      </Painel>

      <Painel
        aberto={confirmando === "excluir"}
        aoMudar={(aberto) => !aberto && setConfirmando(null)}
        titulo="Excluir renda?"
        descricao={renda.descricao}
      >
        <form action={excluirRenda} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={renda.id} />
          <p className="text-sm">
            Isso apaga também todos os recebimentos dela, inclusive os dos meses anteriores, que deixam de contar nos totais.
          </p>
          <p className="text-[13px] text-muted-foreground">Essa ação não pode ser desfeita.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" size="lg" variant="outline" className="h-11 rounded-md text-sm" onClick={() => setConfirmando(null)}>
              Voltar
            </Button>
            <BotaoConfirmar rotulo="Excluir" pendente="Excluindo…" destrutivo />
          </div>
        </form>
      </Painel>
    </>
  );
}

function BotaoConfirmar({ rotulo, pendente, destrutivo }: { rotulo: string; pendente: string; destrutivo?: boolean }) {
  // useFormStatus precisa estar dentro do <form>
  const { pending } = useFormStatus();
  return (
    <Button size="lg" variant={destrutivo ? "destructive" : "default"} disabled={pending} className="h-11 rounded-md text-sm">
      {pending ? pendente : rotulo}
    </Button>
  );
}
