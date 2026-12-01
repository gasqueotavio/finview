"use client";

import { useActionState, useState, useTransition } from "react";
import { CreditCard, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { desfazerPagamentoFatura, pagarFatura, type EstadoCartao } from "@/modules/cartoes/acoes";
import { faturaAberta, fechamentoDaFatura } from "@/modules/cartoes";
import { CampoData } from "@/shared/componentes/campo-data";
import { InputValor } from "@/shared/componentes/campo-valor";
import { Campo, estiloInput } from "@/shared/componentes/campos";
import { Valor, ValorDestaque } from "@/shared/componentes/dinheiro";
import { AmostraCategoria } from "@/shared/componentes/icones";
import { Painel } from "@/shared/componentes/painel";
import { Button } from "@/shared/ui/button";
import { formatarData, prazoRelativo } from "@/shared/formato";
import { cn } from "@/shared/utils";
import type { Fatura } from "../faturas";
import type { CategoriaResumida } from "./lista-contas";

export type CartaoResumido = { nome: string; cor: string; diaFechamento: number; diaVencimento: number };

type Props = {
  fatura: Fatura | null;
  cartao?: CartaoResumido;
  categorias: Record<string, CategoriaResumida>;
  hoje: string;
  aoFechar: () => void;
  aoAbrirItem: (id: string) => void;
};

export function FolhaFatura({ fatura, cartao, categorias, hoje, aoFechar, aoAbrirItem }: Props) {
  // Mantém o conteúdo durante a animação de fechamento.
  const [ultima, setUltima] = useState<Fatura | null>(fatura);
  if (fatura && fatura !== ultima) setUltima(fatura);
  const f = fatura ?? ultima;

  return (
    <Painel
      aberto={fatura !== null}
      aoMudar={(aberto) => !aberto && aoFechar()}
      titulo={`Fatura ${cartao?.nome ?? "do cartão"}`}
      descricao={f ? `Vence em ${formatarData(f.vencimento)}` : undefined}
    >
      {f && <Conteudo key={f.chave} f={f} cartao={cartao} categorias={categorias} hoje={hoje} aoFechar={aoFechar} aoAbrirItem={aoAbrirItem} />}
    </Painel>
  );
}

function Conteudo({ f, cartao, categorias, hoje, aoFechar, aoAbrirItem }: Omit<Props, "fatura"> & { f: Fatura }) {
  const aberta = cartao ? faturaAberta(f.vencimento, cartao, hoje) : false;
  const fechamento = cartao ? fechamentoDaFatura(f.vencimento, cartao) : null;
  const paga = f.situacao === "pago";
  const [pagando, setPagando] = useState(false);
  const [desfazendo, iniciar] = useTransition();

  return (
    <div className="flex flex-col gap-5">
      <div>
        <ValorDestaque valor={paga ? f.totalPago : f.totalPendente} className="text-4xl leading-none font-medium tracking-[-0.04em]" />
        <p
          className={cn(
            "mt-2 text-[13px] text-muted-foreground",
            f.situacao === "atrasado" && "font-medium text-critico",
            paga && "text-sucesso",
          )}
        >
          {paga ? "Paga" : prazoRelativo(f.vencimento, hoje)}
          {fechamento && !paga && (aberta ? ` · fecha em ${formatarData(fechamento)}` : " · fechada")}
        </p>
      </div>

      {aberta && !paga && (
        <p className="text-[13px] text-muted-foreground">
          A fatura ainda está aberta: o que você comprar no cartão até {formatarData(fechamento!)} entra nela.
        </p>
      )}

      <ul className="divide-y border-y text-[13px]">
        {f.itens.map((l) => {
          const c = l.categoriaId ? categorias[l.categoriaId] : undefined;
          return (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => aoAbrirItem(l.id)}
                className="flex w-full items-center gap-3 py-2.5 text-left transition-colors hover:bg-muted/50"
              >
                <span className="dinheiro w-10 shrink-0 text-muted-foreground">
                  {l.ajusteFatura ? "" : formatarData(l.dataCompra ?? l.dataVencimento).slice(0, 5)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate font-medium", l.ajusteFatura && "font-normal text-muted-foreground")}>{l.descricao}</span>
                  {!l.ajusteFatura && (
                    <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <AmostraCategoria cor={c?.cor} />
                      <span className="truncate">{c?.nome ?? "Sem categoria"}</span>
                      {l.numeroParcela && l.totalParcelas && <span className="dinheiro">· {l.numeroParcela}/{l.totalParcelas}</span>}
                    </span>
                  )}
                </span>
                <Valor valor={l.valorPago ?? l.valor} estimado={l.valorEstimado && l.situacao !== "pago"} className="shrink-0" />
              </button>
            </li>
          );
        })}
      </ul>

      {!paga && !pagando && (
        <Button size="lg" className="h-11 rounded-md text-sm" onClick={() => setPagando(true)}>
          <CreditCard />
          Pagar fatura
        </Button>
      )}
      {!paga && pagando && <FormPagarFatura f={f} hoje={hoje} aoConcluir={aoFechar} />}

      {paga && (
        <Button
          size="lg"
          variant="outline"
          disabled={desfazendo}
          className="h-11 rounded-md text-sm"
          onClick={() =>
            iniciar(async () => {
              const r = await desfazerPagamentoFatura(f.cartaoId, f.vencimento);
              if (r.ok) {
                toast("Pagamento da fatura desfeito");
                aoFechar();
              } else toast.error(r.mensagem ?? "Não foi possível desfazer.");
            })
          }
        >
          <Undo2 />
          Desfazer pagamento da fatura
        </Button>
      )}
    </div>
  );
}

const formatarValor = (n: number) => n.toFixed(2).replace(".", ",");

function FormPagarFatura({ f, hoje, aoConcluir }: { f: Fatura; hoje: string; aoConcluir: () => void }) {
  const [estado, acao, pendente] = useActionState(async (prev: EstadoCartao, formData: FormData) => {
    const r = await pagarFatura(prev, formData);
    if (r.ok) {
      toast.success("Fatura paga");
      aoConcluir();
    }
    return r;
  }, {});

  return (
    <form action={acao} className="flex flex-col gap-4">
      <input type="hidden" name="cartaoId" value={f.cartaoId} />
      <input type="hidden" name="vencimento" value={f.vencimento} />
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Valor pago" htmlFor="valorPago" erro={estado.erros?.valorPago?.[0]}>
          <InputValor
            id="valorPago"
            name="valorPago"
            defaultValue={estado.valores?.valorPago ?? formatarValor(f.totalPendente)}
            aria-invalid={Boolean(estado.erros?.valorPago)}
            className={estiloInput}
            autoFocus
          />
        </Campo>
        <Campo rotulo="Data" htmlFor="dataFatura" erro={estado.erros?.data?.[0]}>
          <CampoData id="dataFatura" name="data" defaultValue={estado.valores?.data ?? hoje} invalido={Boolean(estado.erros?.data)} />
        </Campo>
      </div>
      <p className="text-xs text-muted-foreground">
        A soma dos gastos é <Valor valor={f.totalPendente} />. Se a fatura do banco veio diferente, informe o valor dela: a
        diferença entra como ajuste, para mais (juros, anuidade, algo que você não lançou) ou para menos (estorno, desconto).
      </p>
      {estado.mensagem && <p className="text-sm text-critico">{estado.mensagem}</p>}
      <Button size="lg" disabled={pendente} className="h-11 rounded-md text-sm">
        {pendente ? "Pagando…" : "Confirmar pagamento"}
      </Button>
    </form>
  );
}
