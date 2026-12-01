"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { CORES_CATEGORIA } from "@/modules/categorias";
import { Campo, GrupoFormulario, RodapeFormulario, estiloInput } from "@/shared/componentes/campos";
import { Painel } from "@/shared/componentes/painel";
import { SeletorCor } from "@/shared/componentes/seletor-cor";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import type { CartaoComUso } from "../dados";
import { MAX_NOME_CARTAO } from "../validacoes";
import { arquivarCartao, criarCartao, editarCartao, excluirCartao, reativarCartao, type EstadoCartao } from "../acoes";

const estadoInicial: EstadoCartao = {};

/** Sem `cartao`: criação. Com: edição, mais arquivar/reativar/excluir. */
export function FormCartao({ cartao }: { cartao?: CartaoComUso }) {
  const [estado, acao, pendente] = useActionState(cartao ? editarCartao : criarCartao, estadoInicial);
  const [confirmando, setConfirmando] = useState<"arquivar" | "excluir" | null>(null);
  const v = estado.valores;
  const erro = (campo: string) => estado.erros?.[campo]?.[0];
  const [fechamento, setFechamento] = useState(v?.diaFechamento ?? String(cartao?.diaFechamento ?? ""));
  const [vencimento, setVencimento] = useState(v?.diaVencimento ?? String(cartao?.diaVencimento ?? ""));
  const emUso = cartao ? cartao.lancamentos + cartao.compromissos > 0 : false;

  return (
    <>
      <form action={acao} className="flex flex-col">
        {cartao && <input type="hidden" name="id" value={cartao.id} />}
        <GrupoFormulario titulo="Cartão" descricao="Só um apelido. Não informe o número do cartão.">
          <Campo rotulo="Apelido" htmlFor="nome" erro={erro("nome")}>
            <Input
              id="nome"
              name="nome"
              required
              maxLength={MAX_NOME_CARTAO}
              autoFocus={!cartao}
              placeholder="Ex.: Nubank, Itaú, Cartão da casa"
              defaultValue={v?.nome ?? cartao?.nome ?? ""}
              aria-invalid={Boolean(erro("nome"))}
              className={estiloInput}
            />
          </Campo>
          <SeletorCor key={v?.cor} cores={CORES_CATEGORIA} padrao={v?.cor ?? cartao?.cor ?? "#6366f1"} erro={erro("cor")} />
        </GrupoFormulario>

        <GrupoFormulario titulo="Fatura" descricao="Os dias estão no aplicativo do banco ou na própria fatura.">
          <div className="grid grid-cols-2 gap-4">
            <Campo rotulo="Fecha no dia" htmlFor="diaFechamento" erro={erro("diaFechamento")}>
              <Input
                id="diaFechamento"
                name="diaFechamento"
                type="number"
                inputMode="numeric"
                required
                min={1}
                max={31}
                value={fechamento}
                onChange={(e) => setFechamento(e.target.value)}
                aria-invalid={Boolean(erro("diaFechamento"))}
                className={estiloInput}
              />
            </Campo>
            <Campo rotulo="Vence no dia" htmlFor="diaVencimento" erro={erro("diaVencimento")}>
              <Input
                id="diaVencimento"
                name="diaVencimento"
                type="number"
                inputMode="numeric"
                required
                min={1}
                max={31}
                value={vencimento}
                onChange={(e) => setVencimento(e.target.value)}
                aria-invalid={Boolean(erro("diaVencimento"))}
                className={estiloInput}
              />
            </Campo>
          </div>
          <ExplicacaoDias fechamento={Number(fechamento)} vencimento={Number(vencimento)} />
          {cartao && (
            <p className="text-xs text-muted-foreground">
              Mudar os dias vale para as próximas compras. O que já foi lançado continua na fatura em que estava.
            </p>
          )}
        </GrupoFormulario>

        {/* Zona de perigo: separada do fluxo principal e com confirmação */}
        {cartao && (
          <GrupoFormulario
            titulo={cartao.arquivado ? "Reativar ou excluir" : "Arquivar ou excluir"}
            descricao={
              cartao.arquivado
                ? "Reative para voltar a escolhê-lo nos gastos."
                : "Cancelou o cartão? Arquive: ele sai das opções e as faturas antigas continuam."
            }
          >
            <div className="flex flex-wrap gap-2">
              {cartao.arquivado ? (
                // Envia o formulário principal (que já tem o id) para outra ação; não dá para aninhar <form>.
                <Button variant="outline" formAction={reativarCartao} formNoValidate className="h-9 rounded-md">
                  Reativar cartão
                </Button>
              ) : (
                <Button type="button" variant="outline" className="h-9 rounded-md" onClick={() => setConfirmando("arquivar")}>
                  Arquivar cartão
                </Button>
              )}
              {!emUso && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 rounded-md border-critico/40 text-critico hover:bg-critico-suave hover:text-critico"
                  onClick={() => setConfirmando("excluir")}
                >
                  Excluir cartão
                </Button>
              )}
            </div>
            {emUso && (
              <p className="text-xs text-muted-foreground">
                Um cartão com gastos não pode ser excluído (as faturas antigas dependem dele). Arquive.
              </p>
            )}
          </GrupoFormulario>
        )}

        {estado.mensagem && (
          <p aria-live="polite" className="text-sm text-critico">
            {estado.mensagem}
          </p>
        )}

        <RodapeFormulario>
          <Button size="lg" disabled={pendente} className="h-11 w-full rounded-md px-5 text-sm md:h-10 md:w-auto">
            {pendente ? "Salvando…" : cartao ? "Salvar alterações" : "Cadastrar cartão"}
          </Button>
        </RodapeFormulario>
      </form>

      {cartao && (
        <>
          <Painel
            aberto={confirmando === "arquivar"}
            aoMudar={(aberto) => !aberto && setConfirmando(null)}
            titulo="Arquivar cartão?"
            descricao={cartao.nome}
          >
            <form action={arquivarCartao} className="flex flex-col gap-4">
              <input type="hidden" name="id" value={cartao.id} />
              <p className="text-sm text-muted-foreground">
                Ele deixa de aparecer na hora de lançar um gasto. As faturas e parcelas já lançadas continuam. Dá para reativar
                quando quiser.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button type="button" size="lg" variant="outline" className="h-11 rounded-md text-sm" onClick={() => setConfirmando(null)}>
                  Voltar
                </Button>
                <BotaoConfirmar rotulo="Arquivar" pendente="Arquivando…" />
              </div>
            </form>
          </Painel>

          <Painel
            aberto={confirmando === "excluir"}
            aoMudar={(aberto) => !aberto && setConfirmando(null)}
            titulo="Excluir cartão?"
            descricao={cartao.nome}
          >
            <form action={excluirCartao} className="flex flex-col gap-4">
              <input type="hidden" name="id" value={cartao.id} />
              <p className="text-sm">Nenhum gasto usa este cartão.</p>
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
      )}
    </>
  );
}

/** "Compras até o dia 2 entram na fatura que vence no dia 10 do mesmo mês." */
function ExplicacaoDias({ fechamento, vencimento }: { fechamento: number; vencimento: number }) {
  const valido = (d: number) => Number.isInteger(d) && d >= 1 && d <= 31;
  if (!valido(fechamento) || !valido(vencimento) || fechamento === vencimento) return null;
  const ultimaCompra = fechamento === 1 ? "o fim do mês anterior" : `o dia ${fechamento - 1}`;
  const mes = vencimento > fechamento ? "do mesmo mês" : "do mês seguinte";
  return (
    <p className="rounded-md bg-muted/50 px-3 py-2 text-[13px]">
      Compras até {ultimaCompra} entram na fatura que vence no dia {vencimento} {mes}. A partir do dia {fechamento}, já vão
      para a próxima.
    </p>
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
