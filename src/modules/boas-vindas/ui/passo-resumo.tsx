"use client";

import { useEffect, useRef, useState } from "react";
import { BellOff, BellRing, CircleCheck, Pencil } from "lucide-react";
import { Valor, ValorDestaque } from "@/shared/componentes/dinheiro";
import { nomeDaMoeda, simboloDaMoeda } from "@/shared/moeda";
import { cn } from "@/shared/utils";
import { diaNoMes, jaPassou } from "../datas";
import type { Existentes } from "../existentes";
import { Surge, TituloPasso } from "./comum";
import { NOMES_TIPO, numero, type Rascunho } from "./rascunho";

export type Etapa = "moeda" | "renda" | "compromissos" | "notificacoes" | "termos";

/** Número que sobe até o valor (como um saldo sendo calculado). */
function useContagem(alvo: number) {
  const [valor, setValor] = useState(0);
  const quadro = useRef(0);
  useEffect(() => {
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const inicio = performance.now();
    const duracao = reduzido ? 0 : 1100;
    quadro.current = requestAnimationFrame(function passo(agora) {
      const p = duracao === 0 ? 1 : Math.min(1, (agora - inicio) / duracao);
      setValor(alvo * (1 - (1 - p) ** 3));
      if (p < 1) quadro.current = requestAnimationFrame(passo);
    });
    return () => cancelAnimationFrame(quadro.current);
  }, [alvo]);
  return valor;
}

const diaCurto = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** Tudo o que vai ser gravado, para conferir. Cada bloco leva de volta à etapa dele. */
export function PassoResumo({
  rascunho,
  existentes,
  hoje,
  irPara,
}: {
  rascunho: Rascunho;
  /** Já cadastrados: entram nos totais e aparecem marcados, mas não são gravados de novo. */
  existentes: Existentes;
  hoje: string;
  irPara: (e: Etapa) => void;
}) {
  // Totais do mês: o que já existia + o que está sendo adicionado agora.
  const renda =
    existentes.rendas.reduce((s, r) => s + r.valor, 0) + rascunho.rendas.reduce((s, r) => s + numero(r.valor), 0);
  const contas =
    existentes.compromissos.filter((c) => c.mensal).reduce((s, c) => s + c.valor, 0) +
    rascunho.compromissos.reduce((s, c) => s + numero(c.valor), 0);
  const temRenda = rascunho.rendas.length + existentes.rendas.length > 0;
  const outrasFrequencias = existentes.compromissos.some((c) => !c.mensal);
  const sobra = Math.round((renda - contas) * 100) / 100;
  const sobraAnimada = useContagem(sobra);
  const moeda = rascunho.moeda ?? "BRL";
  const algumPassado =
    rascunho.rendas.some((r) => jaPassou(hoje, Number(r.dia))) || rascunho.compromissos.some((c) => jaPassou(hoje, Number(c.dia)));

  return (
    <div className="flex flex-col gap-7">
      <TituloPasso rotulo="Etapa 6 · Resumo" titulo="Confira e confirme." descricao="É isto que vai para a sua conta. Toque em um bloco para ajustar." />

      <Surge ordem={3} className="flex flex-col gap-1 rounded-xl border bg-card p-5">
        <p className="text-[13px] text-muted-foreground">{temRenda ? "Sobra por mês, depois das contas fixas" : "Contas fixas por mês"}</p>
        <ValorDestaque
          valor={temRenda ? sobraAnimada : contas}
          className={cn("text-[44px] leading-none font-semibold tracking-[-0.035em]", temRenda && sobra < 0 && "text-critico")}
        />
        {temRenda && (
          <p className="mt-2 text-[13px] text-muted-foreground">
            <Valor valor={renda} /> de renda − <Valor valor={contas} /> em contas
            {sobra < 0 && ". As contas passam da renda: vale rever os gastos"}
            {outrasFrequencias && ". Contas que não são mensais (anuais, semestrais…) ficam fora desta conta"}.
          </p>
        )}
      </Surge>

      <div className="grid gap-3 md:grid-cols-2">
        <Bloco ordem={4} titulo="Moeda" onEditar={() => irPara("moeda")}>
          <p className="flex items-center gap-2 text-sm">
            <span className="dinheiro flex h-7 min-w-7 items-center justify-center rounded bg-muted px-1.5 text-xs">{simboloDaMoeda(moeda)}</span>
            {nomeDaMoeda(moeda)} ({moeda})
          </p>
        </Bloco>

        <Bloco ordem={5} titulo="Avisos" onEditar={() => irPara("notificacoes")}>
          {rascunho.notificacoes === "ativadas" ? (
            <p className="flex items-center gap-2 text-sm text-sucesso">
              <BellRing className="size-4" />
              Ativados neste aparelho
            </p>
          ) : (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <BellOff className="size-4" />
              Desligados por enquanto
            </p>
          )}
        </Bloco>

        <Bloco ordem={6} titulo={`Renda (${rascunho.rendas.length + existentes.rendas.length})`} onEditar={() => irPara("renda")}>
          {existentes.rendas.length > 0 && (
            <ul className="flex flex-col gap-1.5 opacity-70">
              {existentes.rendas.map((r, i) => (
                <Linha key={`ja-${i}`} nome={r.descricao} detalhe="já cadastrada, continua igual" valor={r.valor} estimado={r.variavel} />
              ))}
            </ul>
          )}
          {rascunho.rendas.length === 0 ? (
            existentes.rendas.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhuma por enquanto. Você cadastra depois em Renda.</p>
            )
          ) : (
            <ul className="flex flex-col gap-1.5">
              {rascunho.rendas.map((r) => (
                <Linha
                  key={r.id}
                  nome={r.descricao}
                  detalhe={`${jaPassou(hoje, Number(r.dia)) ? "recebida em" : "entra em"} ${diaCurto(diaNoMes(hoje, Number(r.dia)))}`}
                  valor={numero(r.valor)}
                  estimado={r.variavel}
                />
              ))}
            </ul>
          )}
        </Bloco>

        <Bloco
          ordem={7}
          titulo={`Contas (${rascunho.compromissos.length + existentes.compromissos.length})`}
          onEditar={() => irPara("compromissos")}
        >
          {existentes.compromissos.length > 0 && (
            <ul className="flex flex-col gap-1.5 opacity-70">
              {existentes.compromissos.map((c, i) => (
                <Linha key={`ja-${i}`} nome={c.descricao} detalhe="já cadastrada, continua igual" valor={c.valor} estimado={c.variavel} />
              ))}
            </ul>
          )}
          {rascunho.compromissos.length === 0 ? (
            existentes.compromissos.length === 0 && (
              <p className="text-sm text-muted-foreground">Nenhuma por enquanto. Você cadastra depois em Compromissos.</p>
            )
          ) : (
            <ul className="flex flex-col gap-1.5">
              {rascunho.compromissos.map((c) => (
                <Linha
                  key={c.id}
                  nome={c.descricao}
                  detalhe={`${NOMES_TIPO[c.tipo]} · ${jaPassou(hoje, Number(c.dia)) ? "paga em" : "vence"} ${diaCurto(diaNoMes(hoje, Number(c.dia)))}`}
                  valor={numero(c.valor)}
                  estimado={c.variavel}
                />
              ))}
            </ul>
          )}
        </Bloco>
      </div>

      {algumPassado && (
        <Surge ordem={8}>
          <p className="text-[13px] text-muted-foreground">
            O que já venceu ou entrou neste mês aparece como pago ou recebido, no dia e no valor informados. Se algo não foi
            pago, é só desmarcar no início.
          </p>
        </Surge>
      )}

      <Surge ordem={9}>
        <button
          type="button"
          onClick={() => irPara("termos")}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <CircleCheck className={cn("size-4", rascunho.aceite ? "text-sucesso" : "text-critico")} />
          {rascunho.aceite ? "Termos de Uso e Política de Privacidade aceitos" : "Falta aceitar os Termos de Uso e a Política de Privacidade"}
        </button>
      </Surge>
    </div>
  );
}

function Bloco({ ordem, titulo, onEditar, children }: { ordem: number; titulo: string; onEditar: () => void; children: React.ReactNode }) {
  return (
    <Surge ordem={ordem} className="group flex flex-col gap-3 rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-medium tracking-[0.06em] text-muted-foreground uppercase">{titulo}</h2>
        <button
          type="button"
          onClick={onEditar}
          className="flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Pencil className="size-3" />
          Ajustar
        </button>
      </div>
      {children}
    </Surge>
  );
}

function Linha({ nome, detalhe, valor, estimado }: { nome: string; detalhe: string; valor: number; estimado: boolean }) {
  return (
    <li className="flex items-baseline justify-between gap-3">
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm">{nome}</span>
        <span className="text-xs text-muted-foreground">{detalhe}</span>
      </span>
      <Valor valor={valor} estimado={estimado} className="text-sm" />
    </li>
  );
}
