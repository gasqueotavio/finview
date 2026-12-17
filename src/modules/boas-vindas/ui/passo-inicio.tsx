"use client";

import { BellRing, CalendarClock, ChartNoAxesColumn, ShieldCheck } from "lucide-react";
import { Surge } from "./comum";

const RECURSOS = [
  {
    icone: CalendarClock,
    titulo: "Toda conta do mês num lugar só",
    texto: "Aluguel, assinaturas, parcelas e impostos anuais: cadastre uma vez e eles aparecem todo mês.",
  },
  {
    icone: BellRing,
    titulo: "Aviso antes de vencer",
    texto: "Um lembrete no celular ou no computador 3 dias antes, na véspera e no dia.",
  },
  {
    icone: ChartNoAxesColumn,
    titulo: "Quanto sobra depois das contas",
    texto: "Sua renda menos o que vence no mês, e a previsão dos próximos meses.",
  },
  {
    icone: ShieldCheck,
    titulo: "Seus dados protegidos",
    texto: "Descrições cifradas com uma chave só sua. Você baixa ou apaga tudo quando quiser.",
  },
];

/** Primeiro passo: o que é o FinView e o que vem a seguir. */
export function PassoInicio({ nome, jaUsa }: { nome: string | null; jaUsa: boolean }) {
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <Surge>
          <p className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">Boas-vindas</p>
        </Surge>
        <Surge ordem={1}>
          <h1 className="text-[34px] leading-[1.05] font-semibold tracking-[-0.035em] text-balance md:text-[44px]">
            {nome ? `Olá, ${nome}.` : "Olá!"}
            <br />
            <span className="text-muted-foreground">{jaUsa ? "O FinView ganhou boas-vindas." : "Vamos organizar o seu mês."}</span>
          </h1>
        </Surge>
        <Surge ordem={2}>
          <p className="max-w-prose text-[15px] text-pretty text-muted-foreground">
            {jaUsa &&
              "Você já usa o FinView: tudo o que cadastrou continua igual. Leva um minuto para escolher a moeda, rever os termos e, se quiser, completar suas rendas e contas. "}
            O FinView não é banco e não mexe no seu dinheiro: ele mostra o que vence, avisa a tempo e calcula quanto sobra.
            {!jaUsa && " Em uns dois minutos você deixa a conta pronta."}
          </p>
        </Surge>
      </header>

      <ul className="grid gap-3 sm:grid-cols-2">
        {RECURSOS.map(({ icone: Icone, titulo, texto }, i) => (
          <Surge key={titulo} como="li" ordem={3 + i} className="flex gap-3 rounded-lg border bg-card p-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted">
              <Icone className="size-[18px]" aria-hidden />
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">{titulo}</span>
              <span className="text-[13px] leading-relaxed text-muted-foreground">{texto}</span>
            </span>
          </Surge>
        ))}
      </ul>

      <Surge ordem={8}>
        <ol className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
          {["Moeda", "Renda", "Contas fixas", "Avisos", "Termos", "Resumo"].map((etapa, i) => (
            <li key={etapa} className="flex items-center gap-1.5">
              <span className="dinheiro text-foreground">{String(i + 1).padStart(2, "0")}</span>
              {etapa}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[13px] text-muted-foreground">
          Nada é salvo até você conferir o resumo no final{jaUsa && ", e nada do que você já tem é alterado ou apagado"}.
        </p>
      </Surge>
    </div>
  );
}
