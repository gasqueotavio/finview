"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Check, ChevronDown, ChevronRight, CircleAlert, CircleCheck, Clock, CreditCard } from "lucide-react";
import { toast } from "sonner";
import { desfazerPagamento, pagarAgora } from "../acoes";
import { Valor } from "@/shared/componentes/dinheiro";
import { AmostraCategoria } from "@/shared/componentes/icones";
import type { Lancamento } from "../dados";
import { agruparFaturas, type Fatura } from "../faturas";
import { diasEntre, formatarData, prazoRelativo } from "@/shared/formato";
import { useFormatarMoeda } from "@/shared/componentes/moeda";
import { cn } from "@/shared/utils";
import { FolhaFatura, type CartaoResumido } from "./folha-fatura";
import { FolhaLancamento } from "./folha-lancamento";

const diaDaSemana = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" });

export type CategoriaResumida = { chave: string | null; nome: string; cor: string; arquivada: boolean };

type Props = {
  lancamentos: Lancamento[];
  categorias: Record<string, CategoriaResumida>;
  /** Por id, inclusive arquivados (faturas antigas). */
  cartoes?: Record<string, CartaoResumido>;
  hoje: string;
  /** "cartaoId:AAAA-MM-DD": abre essa fatura ao carregar (atalho vindo do histórico). */
  faturaInicial?: string;
};

/** Uma linha da lista: uma conta solta ou uma fatura de cartão (que junta vários gastos). */
type Entrada = { tipo: "conta"; l: Lancamento } | { tipo: "fatura"; f: Fatura };

const emAberto = (l: Lancamento) => l.situacao === "pendente" || l.situacao === "atrasado";

export function ListaContas({ lancamentos, categorias, cartoes = {}, hoje, faturaInicial }: Props) {
  const formatarMoeda = useFormatarMoeda();
  const [, iniciar] = useTransition();
  // Some da lista "a pagar" na hora; o servidor confirma em seguida.
  const [lista, marcarPago] = useOptimistic(lancamentos, (atual, id: string) =>
    atual.map((l) =>
      l.id === id ? { ...l, situacao: "pago" as const, dataPagamento: hoje, valorPago: l.valor } : l,
    ),
  );

  // Guarda só o id/chave: depois de pagar ou corrigir o valor, o painel mostra os dados novos.
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null);
  const [faturaChave, setFaturaChave] = useState<string | null>(faturaInicial ?? null);
  const selecionado = lista.find((l) => l.id === selecionadoId) ?? null;

  // Gastos no cartão viram uma linha por fatura: o dinheiro sai uma vez só, no vencimento dela.
  const { soltos, faturas } = agruparFaturas(lista);
  const faturaSelecionada = faturas.find((f) => f.chave === faturaChave) ?? null;

  const aPagar: Entrada[] = [
    ...soltos.filter(emAberto).map((l): Entrada => ({ tipo: "conta", l })),
    ...faturas.filter((f) => f.situacao !== "pago").map((f): Entrada => ({ tipo: "fatura", f })),
  ];
  const pagas: Entrada[] = [
    ...soltos.filter((l) => l.situacao === "pago").map((l): Entrada => ({ tipo: "conta", l })),
    ...faturas.filter((f) => f.situacao === "pago").map((f): Entrada => ({ tipo: "fatura", f })),
  ];

  function pagarRapido(l: Lancamento) {
    iniciar(async () => {
      marcarPago(l.id);
      const r = await pagarAgora(l.id);
      if (!r.ok) {
        toast.error(r.mensagem ?? "Não foi possível pagar.");
        return;
      }
      toast.success(`${l.descricao} paga`, {
        description: formatarMoeda(l.valor),
        action: {
          label: "Desfazer",
          onClick: async () => {
            const d = await desfazerPagamento(l.id);
            if (!d.ok) toast.error(d.mensagem ?? "Não foi possível desfazer.");
          },
        },
      });
    });
  }

  const vencimentoDe = (e: Entrada) => (e.tipo === "conta" ? e.l.dataVencimento : e.f.vencimento);
  const atrasada = (e: Entrada) => (e.tipo === "conta" ? e.l.situacao === "atrasado" : e.f.situacao === "atrasado");
  const valorAPagar = (e: Entrada) => (e.tipo === "conta" ? e.l.valor : e.f.totalPendente);
  const valorPago = (e: Entrada) => (e.tipo === "conta" ? (e.l.valorPago ?? e.l.valor) : e.f.totalPago);

  // Agrupa as contas a pagar por dia de vencimento
  const grupos = new Map<string, Entrada[]>();
  for (const e of [...aPagar].sort((a, b) => vencimentoDe(a).localeCompare(vencimentoDe(b)))) {
    grupos.set(vencimentoDe(e), [...(grupos.get(vencimentoDe(e)) ?? []), e]);
  }

  const totalAPagar = aPagar.reduce((soma, e) => soma + valorAPagar(e), 0);

  function linha(e: Entrada, comPagar: boolean) {
    if (e.tipo === "fatura") {
      return (
        <LinhaFatura
          key={e.f.chave}
          f={e.f}
          cartao={cartoes[e.f.cartaoId]}
          hoje={hoje}
          aoAbrir={() => setFaturaChave(e.f.chave)}
        />
      );
    }
    const l = e.l;
    return (
      <LinhaConta
        key={l.id}
        l={l}
        categoria={l.categoriaId ? categorias[l.categoriaId] : undefined}
        hoje={hoje}
        aoAbrir={() => setSelecionadoId(l.id)}
        aoPagar={comPagar ? () => pagarRapido(l) : undefined}
      />
    );
  }

  return (
    <>
      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-[15px] font-semibold">Vencimentos</h2>
          {aPagar.length > 0 && (
            <p className="text-[13px] text-muted-foreground">
              {aPagar.length} a pagar · <Valor valor={totalAPagar} className="text-foreground" />
            </p>
          )}
        </div>

        {aPagar.length === 0 ? (
          <div className="flex items-center gap-3 border-y py-5 text-sm">
            <CircleCheck className="size-4 text-sucesso" />
            <span>
              <strong className="font-medium">Tudo em dia.</strong>{" "}
              <span className="text-muted-foreground">Nenhuma conta pendente neste mês.</span>
            </span>
          </div>
        ) : (
          // No celular a lista vai de borda a borda, como as listas nativas; no desktop vira uma tabela com moldura.
          <ol className="-mx-4 divide-y border-y bg-card md:mx-0 md:rounded-lg md:border">
            {[...grupos.entries()].map(([dia, itens]) => (
              <li key={dia} className="grid grid-cols-[3.5rem_minmax(0,1fr)] md:grid-cols-[4rem_minmax(0,1fr)]">
                <Data iso={dia} hoje={hoje} atrasada={itens.some(atrasada)} />
                <ul className="divide-y">{itens.map((e) => linha(e, true))}</ul>
              </li>
            ))}
          </ol>
        )}
      </section>

      {pagas.length > 0 && (
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
            <ChevronDown className="size-3.5 -rotate-90 transition-transform group-open:rotate-0" />
            <span>
              <span className="font-medium text-foreground">Pagas</span> · {pagas.length} ·{" "}
              <Valor valor={pagas.reduce((s, e) => s + valorPago(e), 0)} />
            </span>
          </summary>
          <ul className="-mx-4 mt-3 divide-y border-y bg-card md:mx-0 md:rounded-lg md:border">{pagas.map((e) => linha(e, false))}</ul>
        </details>
      )}

      <FolhaLancamento
        lancamento={selecionado}
        categoria={selecionado?.categoriaId ? categorias[selecionado.categoriaId] : undefined}
        categorias={categorias}
        hoje={hoje}
        aoFechar={() => setSelecionadoId(null)}
        aoAbrirFatura={(l) => {
          setSelecionadoId(null);
          setFaturaChave(`${l.cartaoId}:${l.dataVencimento}`);
        }}
      />
      <FolhaFatura
        fatura={faturaSelecionada}
        cartao={faturaSelecionada ? cartoes[faturaSelecionada.cartaoId] : undefined}
        categorias={categorias}
        hoje={hoje}
        aoFechar={() => setFaturaChave(null)}
        aoAbrirItem={(id) => {
          setFaturaChave(null);
          setSelecionadoId(id);
        }}
      />
    </>
  );
}

/** A fatura como uma conta só: cartão, quantos gastos, quando fecha, total. Tocar abre os itens. */
function LinhaFatura({ f, cartao, hoje, aoAbrir }: { f: Fatura; cartao?: CartaoResumido; hoje: string; aoAbrir: () => void }) {
  const paga = f.situacao === "pago";
  const gastos = f.itens.filter((l) => !l.ajusteFatura).length;

  return (
    <li className="group flex items-center gap-2 pl-3 transition-colors hover:bg-muted/50 md:pl-4">
      <button type="button" onClick={aoAbrir} className="flex min-w-0 flex-1 items-center gap-3 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className={cn("flex items-center gap-1.5 truncate text-sm font-medium", paga && "text-muted-foreground")}>
            <CreditCard className="size-3.5 shrink-0" style={{ color: cartao?.cor }} />
            Fatura {cartao?.nome ?? "do cartão"}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
            {paga ? (
              <>
                <CircleCheck className="size-3 shrink-0 text-sucesso" />
                Paga
              </>
            ) : f.situacao === "atrasado" ? (
              <span className="flex items-center gap-1 font-medium text-critico">
                <CircleAlert className="size-3 shrink-0" />
                {prazoRelativo(f.vencimento, hoje)}
              </span>
            ) : (
              <>
                {gastos} {gastos === 1 ? "gasto" : "gastos"}
              </>
            )}
          </span>
        </span>
        <Valor
          valor={paga ? f.totalPago : f.totalPendente}
          estimado={!paga && f.itens.some((l) => l.valorEstimado && emAberto(l))}
          className={cn("shrink-0 text-right text-sm font-medium", paga && "font-normal text-muted-foreground")}
        />
      </button>
      {/* Mesmo lugar do "pagar" das contas, mas abre a fatura: o valor do banco pode ser outro. */}
      <span className="flex size-11 shrink-0 items-center justify-center text-muted-foreground md:mr-1" aria-hidden>
        <ChevronRight className="size-4" />
      </span>
    </li>
  );
}

/** Coluna da data, como num extrato: o dia em destaque e o dia da semana embaixo. */
function Data({ iso, hoje, atrasada }: { iso: string; hoje: string; atrasada: boolean }) {
  const distancia = diasEntre(hoje, iso);
  const legenda =
    distancia === 0 ? "hoje" : distancia === 1 ? "amanhã" : distancia === -1 ? "ontem" : diaDaSemana.format(new Date(`${iso}T00:00:00Z`)).replace(".", "");

  return (
    <div className="flex flex-col items-center border-r pt-3 text-center">
      <span className={cn("dinheiro text-lg leading-none font-medium", atrasada && "text-critico")}>{iso.slice(8, 10)}</span>
      <span className={cn("mt-1 text-[10px] font-medium tracking-[0.04em] text-muted-foreground uppercase", distancia === 0 && "text-foreground")}>
        {legenda}
      </span>
    </div>
  );
}

function LinhaConta({
  l,
  categoria,
  hoje,
  aoAbrir,
  aoPagar,
}: {
  l: Lancamento;
  categoria?: CategoriaResumida;
  hoje: string;
  aoAbrir: () => void;
  aoPagar?: () => void;
}) {
  const atrasada = l.situacao === "atrasado";
  const paga = l.situacao === "pago";
  const parcela = l.numeroParcela
    ? l.totalParcelas
      ? `${l.numeroParcela}/${l.totalParcelas}`
      : l.anoReferencia
        ? `${l.numeroParcela}ª de ${l.anoReferencia}`
        : null
    : null;
  const valorExibido = paga && l.valorPago !== null ? l.valorPago : l.valor;

  return (
    <li className="group flex items-center gap-2 pl-3 transition-colors hover:bg-muted/50 md:pl-4">
      <button type="button" onClick={aoAbrir} className="flex min-w-0 flex-1 items-center gap-3 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate text-sm font-medium", paga && "text-muted-foreground")}>{l.descricao}</span>
          <span className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
            {paga ? (
              <>
                <CircleCheck className="size-3 shrink-0 text-sucesso" />
                Paga {l.dataPagamento && `em ${formatarData(l.dataPagamento).slice(0, 5)}`}
              </>
            ) : atrasada ? (
              <span className="flex items-center gap-1 font-medium text-critico">
                <CircleAlert className="size-3 shrink-0" />
                {prazoRelativo(l.dataVencimento, hoje)}
              </span>
            ) : l.valorEstimado ? (
              <>
                <Clock className="size-3 shrink-0" />
                Valor estimado
              </>
            ) : (
              <>
                <AmostraCategoria cor={categoria?.cor} />
                {categoria?.nome ?? "Sem categoria"}
              </>
            )}
            {parcela && <span className="dinheiro">· {parcela}</span>}
          </span>
        </span>
        <Valor
          valor={valorExibido}
          estimado={l.valorEstimado && !paga}
          className={cn("shrink-0 text-right text-sm font-medium", paga && "font-normal text-muted-foreground")}
        />
      </button>

      {aoPagar ? (
        <button
          type="button"
          onClick={l.valorEstimado ? aoAbrir : aoPagar}
          aria-label={l.valorEstimado ? `Informar valor de ${l.descricao}` : `Marcar ${l.descricao} como paga`}
          title={l.valorEstimado ? "Informe o valor real para pagar" : "Marcar como paga"}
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
