"use client";

import Link from "next/link";
import { useActionState, useOptimistic, useState, useTransition } from "react";
import { ArrowRight, Check, CircleCheck, Clock, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  confirmarRecebimento,
  desfazerRecebimento,
  editarRecebimento,
  excluirRecebimentoAvulso,
  receberAgora,
  type EstadoRenda,
} from "../acoes";
import { CampoData } from "@/shared/componentes/campo-data";
import { Campo, estiloInput } from "@/shared/componentes/campos";
import { Valor } from "@/shared/componentes/dinheiro";
import { Painel } from "@/shared/componentes/painel";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { InputValor } from "@/shared/componentes/campo-valor";
import type { Recebimento, ResumoRenda } from "../dominio";
import { formatarData } from "@/shared/formato";
import { useFormatarMoeda } from "@/shared/componentes/moeda";
import { cn } from "@/shared/utils";

type Props = {
  recebimentos: Recebimento[];
  resumo: ResumoRenda;
  /** A pessoa já cadastrou alguma renda (mesmo que não entre nada neste mês). */
  temRenda: boolean;
  hoje: string;
};

/** O que o painel mostra: o resumo com as opções, a edição da previsão ou a confirmação do recebimento. */
type Modo = "resumo" | "editar" | "receber";

const emReais = (n: number) => n.toFixed(2).replace(".", ",");

export function RendaDoMes({ recebimentos, resumo, temRenda, hoje }: Props) {
  const formatarMoeda = useFormatarMoeda();
  const [, iniciar] = useTransition();
  const [lista, marcarRecebido] = useOptimistic(recebimentos, (atual, id: string) =>
    atual.map((r) => (r.id === id ? { ...r, dataRecebimento: hoje, valorRecebido: r.valor } : r)),
  );
  const [selecao, setSelecao] = useState<{ id: string; modo: Modo } | null>(null);
  const selecionado = selecao ? (lista.find((r) => r.id === selecao.id) ?? null) : null;

  if (!temRenda && recebimentos.length === 0) {
    return (
      <section className="flex flex-col gap-3">
        <h2 className="text-[15px] font-semibold">Renda</h2>
        <div className="flex flex-col items-start gap-2 border-y py-4">
          <p className="text-[13px] text-muted-foreground">
            Cadastre o que entra no mês para saber quanto sobra depois das contas.
          </p>
          <Link href="/renda/nova" className="flex items-center gap-1.5 text-[13px] font-medium underline-offset-4 hover:underline">
            <Plus className="size-3.5" />
            Cadastrar renda
          </Link>
        </div>
      </section>
    );
  }

  function receberRapido(r: Recebimento) {
    iniciar(async () => {
      marcarRecebido(r.id);
      const resultado = await receberAgora(r.id);
      if (!resultado.ok) {
        toast.error(resultado.mensagem ?? "Não foi possível confirmar.");
        return;
      }
      toast.success(`${r.descricao} recebido`, {
        description: formatarMoeda(r.valor),
        action: {
          label: "Desfazer",
          onClick: async () => {
            const d = await desfazerRecebimento(r.id);
            if (!d.ok) toast.error(d.mensagem ?? "Não foi possível desfazer.");
          },
        },
      });
    });
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-[15px] font-semibold">Renda</h2>
        <Link href="/renda" className="flex items-center gap-1 text-[13px] text-muted-foreground transition-colors hover:text-foreground">
          Gerenciar
          <ArrowRight className="size-3.5" />
        </Link>
      </div>

      {lista.length === 0 ? (
        <p className="border-y py-4 text-[13px] text-muted-foreground">Nenhuma entrada prevista neste mês.</p>
      ) : (
        <ul className="-mx-4 divide-y border-y bg-card md:mx-0 md:rounded-lg md:border">
          {lista.map((r) => (
            <LinhaRecebimento
              key={r.id}
              r={r}
              aoAbrir={() => setSelecao({ id: r.id, modo: "resumo" })}
              // Valor estimado não se confirma às cegas: abre direto a confirmação para informar quanto entrou.
              aoReceber={
                r.dataRecebimento ? undefined : r.valorEstimado ? () => setSelecao({ id: r.id, modo: "receber" }) : () => receberRapido(r)
              }
            />
          ))}
        </ul>
      )}

      {lista.length > 0 && (
        <p className="text-[13px] text-muted-foreground">
          Recebido <Valor valor={resumo.recebido} className="text-foreground" /> de{" "}
          <Valor valor={resumo.previsto} estimado={resumo.temEstimativa} className="text-foreground" />
        </p>
      )}

      <Painel
        aberto={selecionado !== null}
        aoMudar={(aberto) => !aberto && setSelecao(null)}
        titulo={selecionado?.descricao ?? ""}
        descricao={selecionado?.rendaId === null ? "Entrada avulsa" : selecionado ? "Renda de todo mês" : undefined}
      >
        {selecionado && selecao && (
          <DetalheRecebimento
            key={selecionado.id}
            r={selecionado}
            hoje={hoje}
            modoInicial={selecao.modo}
            aoFechar={() => setSelecao(null)}
          />
        )}
      </Painel>
    </section>
  );
}

function LinhaRecebimento({ r, aoAbrir, aoReceber }: { r: Recebimento; aoAbrir: () => void; aoReceber?: () => void }) {
  const recebido = r.dataRecebimento !== null;

  return (
    <li className="group flex items-center gap-2 pl-3 transition-colors hover:bg-muted/50 md:pl-4">
      <button type="button" onClick={aoAbrir} className="flex min-w-0 flex-1 items-center gap-3 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate text-sm font-medium", recebido && "text-muted-foreground")}>{r.descricao}</span>
          <span className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
            {recebido ? (
              <>
                <CircleCheck className="size-3 shrink-0 text-sucesso" />
                Recebido em {formatarData(r.dataRecebimento!).slice(0, 5)}
              </>
            ) : r.valorEstimado ? (
              <>
                <Clock className="size-3 shrink-0" />
                Estimativa · dia {r.dataPrevista.slice(8, 10)}
              </>
            ) : (
              `Previsto para ${formatarData(r.dataPrevista).slice(0, 5)}`
            )}
          </span>
        </span>
        <Valor
          valor={r.valorRecebido ?? r.valor}
          estimado={r.valorEstimado && !recebido}
          className={cn("shrink-0 text-right text-sm font-medium", recebido && "font-normal text-muted-foreground")}
        />
      </button>

      {aoReceber ? (
        <button
          type="button"
          onClick={aoReceber}
          aria-label={r.valorEstimado ? `Informar quanto entrou de ${r.descricao}` : `Marcar ${r.descricao} como recebido`}
          title={r.valorEstimado ? "Informe quanto entrou" : "Marcar como recebido"}
          className="flex size-11 shrink-0 items-center justify-center md:mr-1"
        >
          <span className="flex size-5 items-center justify-center rounded-[5px] border-[1.5px] border-input bg-card text-transparent transition-colors group-hover:border-muted-foreground [button:hover>&]:border-foreground [button:hover>&]:text-foreground">
            <Check className="size-3" strokeWidth={3} />
          </span>
        </button>
      ) : (
        <span className="w-2 shrink-0 md:w-3" />
      )}
    </li>
  );
}

function DetalheRecebimento({
  r,
  hoje,
  modoInicial,
  aoFechar,
}: {
  r: Recebimento;
  hoje: string;
  modoInicial: Modo;
  aoFechar: () => void;
}) {
  const [modo, setModo] = useState<Modo>(modoInicial);
  const [pendente, iniciar] = useTransition();
  const avulso = r.rendaId === null;

  if (r.dataRecebimento !== null) {
    return (
      <div className="flex flex-col gap-4">
        <Resumo rotulo={`Recebido em ${formatarData(r.dataRecebimento)}`} valor={r.valorRecebido ?? r.valor} />
        <Button
          size="lg"
          variant="outline"
          disabled={pendente}
          className="h-11 rounded-md text-sm"
          onClick={() =>
            iniciar(async () => {
              const d = await desfazerRecebimento(r.id);
              if (!d.ok) toast.error(d.mensagem ?? "Não foi possível desfazer.");
              else toast("Voltou para a previsão");
            })
          }
        >
          {pendente ? "Desfazendo…" : "Ainda não recebi"}
        </Button>
        {avulso && <BotaoExcluirAvulso r={r} aoFechar={aoFechar} />}
      </div>
    );
  }

  if (modo === "editar") return <FormEditarPrevisao r={r} aoVoltar={() => setModo("resumo")} aoFechar={aoFechar} />;
  if (modo === "receber") return <FormConfirmar r={r} hoje={hoje} aoVoltar={() => setModo("resumo")} aoFechar={aoFechar} />;

  return (
    <div className="flex flex-col gap-4">
      <Resumo rotulo={`Previsto para ${formatarData(r.dataPrevista)}`} valor={r.valor} estimado={r.valorEstimado} />
      <div className="grid grid-cols-2 gap-2">
        <Button size="lg" variant="outline" className="h-11 rounded-md text-sm" onClick={() => setModo("editar")}>
          Editar previsão
        </Button>
        <Button size="lg" className="h-11 rounded-md text-sm" onClick={() => setModo("receber")}>
          Confirmar recebimento
        </Button>
      </div>
      {avulso && <BotaoExcluirAvulso r={r} aoFechar={aoFechar} />}
    </div>
  );
}

function Resumo({ rotulo, valor, estimado }: { rotulo: string; valor: number; estimado?: boolean }) {
  return (
    <p className="flex justify-between gap-4 border-y py-2.5 text-[13px]">
      <span className="text-muted-foreground">{rotulo}</span>
      <Valor valor={valor} estimado={estimado} />
    </p>
  );
}

/** Muda o valor e a data previstos, sem marcar como recebido. */
function FormEditarPrevisao({ r, aoVoltar, aoFechar }: { r: Recebimento; aoVoltar: () => void; aoFechar: () => void }) {
  const avulso = r.rendaId === null;
  const [estado, acao, salvando] = useActionState(async (prev: EstadoRenda, formData: FormData) => {
    const resultado = await editarRecebimento(prev, formData);
    if (resultado.ok) {
      toast.success("Previsão atualizada");
      aoFechar();
    }
    return resultado;
  }, {});
  const v = estado.valores;

  return (
    <form action={acao} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={r.id} />
      {avulso && (
        <Campo rotulo="Descrição" htmlFor="descricaoRecebimento" erro={estado.erros?.descricao?.[0]}>
          <Input
            id="descricaoRecebimento"
            name="descricao"
            required
            maxLength={120}
            defaultValue={v?.descricao ?? r.descricao}
            className={estiloInput}
          />
        </Campo>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Valor previsto" htmlFor="valorPrevisto" erro={estado.erros?.valor?.[0]}>
          <InputValor
            id="valorPrevisto"
            name="valor"
            defaultValue={v?.valor ?? emReais(r.valor)}
            aria-invalid={Boolean(estado.erros?.valor)}
            className={estiloInput}
          />
        </Campo>
        <Campo rotulo="Data prevista" htmlFor="dataPrevista" erro={estado.erros?.data?.[0]}>
          <CampoData id="dataPrevista" name="data" defaultValue={v?.data ?? r.dataPrevista} invalido={Boolean(estado.erros?.data)} />
        </Campo>
      </div>
      {!avulso && (
        <p className="text-xs text-muted-foreground">
          Muda só este mês.{" "}
          <Link href={`/renda/${r.rendaId}/editar`} className="font-medium text-foreground underline underline-offset-4">
            Editar a renda
          </Link>{" "}
          muda todos os meses daqui para a frente.
        </p>
      )}
      {estado.mensagem && <p className="text-sm text-critico">{estado.mensagem}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" size="lg" variant="outline" className="h-11 rounded-md text-sm" onClick={aoVoltar}>
          Voltar
        </Button>
        <Button size="lg" disabled={salvando} className="h-11 rounded-md text-sm">
          {salvando ? "Salvando…" : "Salvar"}
        </Button>
      </div>
    </form>
  );
}

/** Registra que o dinheiro entrou, com o valor e a data reais. */
function FormConfirmar({ r, hoje, aoVoltar, aoFechar }: { r: Recebimento; hoje: string; aoVoltar: () => void; aoFechar: () => void }) {
  const [estado, acao, confirmando] = useActionState(async (prev: EstadoRenda, formData: FormData) => {
    const resultado = await confirmarRecebimento(prev, formData);
    if (resultado.ok) {
      toast.success(`${r.descricao} recebido`);
      aoFechar();
    }
    return resultado;
  }, {});

  return (
    <form action={acao} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={r.id} />
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Valor recebido" htmlFor="valorRecebido" erro={estado.erros?.valor?.[0]}>
          <InputValor
            id="valorRecebido"
            name="valor"
            autoFocus={r.valorEstimado}
            defaultValue={estado.valores?.valor ?? emReais(r.valor)}
            aria-invalid={Boolean(estado.erros?.valor)}
            className={estiloInput}
          />
        </Campo>
        <Campo rotulo="Recebido em" htmlFor="dataRecebimento" erro={estado.erros?.data?.[0]}>
          <CampoData
            id="dataRecebimento"
            name="data"
            defaultValue={estado.valores?.data ?? (r.dataPrevista < hoje ? r.dataPrevista : hoje)}
            invalido={Boolean(estado.erros?.data)}
          />
        </Campo>
      </div>
      {r.valorEstimado && (
        <p className="text-xs text-muted-foreground">O valor previsto era uma estimativa; o que você informar passa a valer para este mês.</p>
      )}
      {estado.mensagem && <p className="text-sm text-critico">{estado.mensagem}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" size="lg" variant="outline" className="h-11 rounded-md text-sm" onClick={aoVoltar}>
          Voltar
        </Button>
        <Button size="lg" disabled={confirmando} className="h-11 rounded-md text-sm">
          {confirmando ? "Salvando…" : "Confirmar"}
        </Button>
      </div>
    </form>
  );
}

function BotaoExcluirAvulso({ r, aoFechar }: { r: Recebimento; aoFechar: () => void }) {
  const [pendente, iniciar] = useTransition();
  return (
    <Button
      type="button"
      variant="ghost"
      disabled={pendente}
      className="h-9 rounded-md text-[13px] text-critico hover:bg-critico-suave hover:text-critico"
      onClick={() =>
        iniciar(async () => {
          const d = await excluirRecebimentoAvulso(r.id);
          if (!d.ok) {
            toast.error(d.mensagem ?? "Não foi possível excluir.");
            return;
          }
          toast(`${r.descricao} excluído`);
          aoFechar();
        })
      }
    >
      {pendente ? "Excluindo…" : "Excluir esta entrada"}
    </Button>
  );
}
