"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Check, LoaderCircle } from "lucide-react";
import { MoedaProvider } from "@/shared/componentes/moeda";
import { Marca } from "@/shared/componentes/marca";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/utils";
import { concluirBoasVindas } from "../acoes";
import { PassoCompromissos } from "./passo-compromissos";
import { PassoInicio } from "./passo-inicio";
import { PassoMoeda } from "./passo-moeda";
import { PassoNotificacoes } from "./passo-notificacoes";
import { PassoRenda } from "./passo-renda";
import { PassoResumo, type Etapa } from "./passo-resumo";
import { PassoTermos } from "./passo-termos";
import { paraEnvio, type ControlePasso, type Rascunho } from "./rascunho";
import { temExistentes, type Existentes } from "../existentes";

const PASSOS = ["inicio", "moeda", "renda", "compromissos", "notificacoes", "termos", "resumo"] as const;
type Passo = (typeof PASSOS)[number];

/**
 * Boas-vindas do primeiro acesso: o que é o FinView, moeda, renda, contas fixas, avisos,
 * termos e resumo. Tudo fica no navegador até a pessoa confirmar o resumo.
 */
export function Assistente({
  nome,
  hoje,
  existentes,
  moedaAtual,
}: {
  nome: string | null;
  hoje: string;
  /** O que a pessoa já tinha cadastrado: aparece nos passos e no resumo, sem ser alterado. */
  existentes: Existentes;
  moedaAtual: string;
}) {
  const jaUsa = temExistentes(existentes);
  const [indice, setIndice] = useState(0);
  // Para onde a transição desliza: avançar entra pela direita, voltar pela esquerda.
  const [sentido, setSentido] = useState<1 | -1>(1);
  const [rascunho, setRascunho] = useState<Rascunho>({
    // Conta nova escolhe do zero; quem já usava começa com a moeda de hoje marcada.
    moeda: jaUsa ? moedaAtual : null,
    rendas: [],
    compromissos: [],
    notificacoes: null,
    aceite: false,
  });
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const controle = useRef<ControlePasso>(null);
  const topo = useRef<HTMLDivElement>(null);
  const passo: Passo = PASSOS[indice];

  // Cada passo começa do topo (no celular o anterior pode ter rolado bastante).
  useEffect(() => {
    topo.current?.scrollIntoView({ block: "start" });
    window.scrollTo({ top: 0 });
  }, [indice]);

  const mudar = (parte: Partial<Rascunho>) => setRascunho((r) => ({ ...r, ...parte }));

  function ir(para: number) {
    setErro(null);
    setSentido(para > indice ? 1 : -1);
    setIndice(Math.max(0, Math.min(PASSOS.length - 1, para)));
  }

  function avancar() {
    // Item preenchido e não adicionado (renda, conta): adiciona ou mostra o erro.
    if (controle.current && !controle.current.antesDeAvancar()) return;
    ir(indice + 1);
  }

  function confirmar() {
    setErro(null);
    iniciar(async () => {
      // Em caso de sucesso a ação redireciona para o início e não volta aqui.
      const r = await concluirBoasVindas(paraEnvio(rascunho));
      if (r?.mensagem) setErro([r.mensagem, ...(r.erros ?? [])].join(" "));
    });
  }

  const podeAvancar = passo === "moeda" ? rascunho.moeda !== null : passo === "termos" ? rascunho.aceite : true;
  const textoAvancar =
    passo === "inicio"
      ? "Começar"
      : passo === "renda" && rascunho.rendas.length === 0 && existentes.rendas.length === 0
        ? "Pular por enquanto"
        : passo === "compromissos" && rascunho.compromissos.length === 0 && existentes.compromissos.length === 0
          ? "Pular por enquanto"
          : passo === "notificacoes" && rascunho.notificacoes === null
            ? "Decidir depois"
            : "Continuar";

  // Etapas numeradas: da moeda (1) ao resumo (6); a abertura não conta.
  const etapa = indice;
  const total = PASSOS.length - 1;

  return (
    <MoedaProvider moeda={rascunho.moeda ?? "BRL"}>
      <div ref={topo} className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
          <div className="mx-auto flex h-14 w-full max-w-2xl items-center justify-between gap-4 px-5">
            <Marca />
            {etapa > 0 && (
              <span className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
                Etapa {etapa} de {total}
              </span>
            )}
          </div>
          {/* Barra de progresso: cresce a cada etapa. */}
          <div
            className="h-0.5 bg-border"
            role="progressbar"
            aria-label="Progresso das boas-vindas"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={etapa}
          >
            <div
              className="h-full bg-foreground transition-[width] duration-500 ease-out motion-reduce:transition-none"
              style={{ width: `${(etapa / total) * 100}%` }}
            />
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-5 pt-8 pb-36 md:pt-14">
          {/* A chave remonta o passo: cada troca anima a entrada (e as entradas internas em sequência). */}
          <div
            key={passo}
            className={cn(
              "animate-in fade-in duration-500 ease-out motion-reduce:animate-none",
              sentido === 1 ? "slide-in-from-right-8" : "slide-in-from-left-8",
            )}
          >
            {passo === "inicio" && <PassoInicio nome={nome} jaUsa={jaUsa} />}
            {passo === "moeda" && <PassoMoeda moeda={rascunho.moeda} jaUsa={jaUsa} aoEscolher={(moeda) => mudar({ moeda })} />}
            {passo === "renda" && <PassoRenda controle={controle} existentes={existentes.rendas} rendas={rascunho.rendas} aoMudar={(rendas) => mudar({ rendas })} />}
            {passo === "compromissos" && (
              <PassoCompromissos
                controle={controle}
                existentes={existentes}
                compromissos={rascunho.compromissos}
                aoMudar={(compromissos) => mudar({ compromissos })}
              />
            )}
            {passo === "notificacoes" && (
              <PassoNotificacoes escolha={rascunho.notificacoes} aoEscolher={(notificacoes) => mudar({ notificacoes })} />
            )}
            {passo === "termos" && <PassoTermos aceite={rascunho.aceite} aoMudar={(aceite) => mudar({ aceite })} />}
            {passo === "resumo" && (
              <PassoResumo rascunho={rascunho} existentes={existentes} hoje={hoje} irPara={(e: Etapa) => ir(PASSOS.indexOf(e))} />
            )}
          </div>

          {erro && (
            <p role="alert" className="mt-6 rounded-md border border-critico/40 bg-critico-suave px-3 py-2 text-sm text-critico">
              {erro}
            </p>
          )}
        </main>

        {/* Navegação fixa embaixo (alcance do polegar no celular). */}
        <footer className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          <div className="mx-auto flex h-[72px] w-full max-w-2xl items-center justify-between gap-3 px-5">
            {indice > 0 ? (
              <Button type="button" variant="ghost" onClick={() => ir(indice - 1)} disabled={salvando} className="h-11 rounded-md px-3">
                <ArrowLeft />
                Voltar
              </Button>
            ) : (
              <span />
            )}

            {passo === "resumo" ? (
              <Button
                type="button"
                size="lg"
                onClick={confirmar}
                disabled={salvando || !rascunho.aceite || rascunho.moeda === null}
                className="h-11 rounded-md px-5"
              >
                {salvando ? <LoaderCircle className="animate-spin" /> : <Check />}
                {salvando ? "Preparando seu painel…" : "Confirmar e começar"}
              </Button>
            ) : (
              <Button type="button" size="lg" onClick={avancar} disabled={!podeAvancar} className="h-11 rounded-md px-5">
                {textoAvancar}
                <ArrowRight />
              </Button>
            )}
          </div>
        </footer>

        {salvando && <Preparando />}
      </div>
    </MoedaProvider>
  );
}

const TAREFAS = ["Guardando a moeda", "Criando as rendas do ano", "Gerando as contas dos próximos meses", "Registrando o aceite"];

/** Enquanto grava: as tarefas vão se marcando, para a espera não parecer travada. */
function Preparando() {
  const [feitas, setFeitas] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setFeitas((n) => Math.min(TAREFAS.length - 1, n + 1)), 650);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 px-6 backdrop-blur-sm animate-in fade-in duration-300"
    >
      <div className="flex w-full max-w-xs flex-col gap-5">
        <p className="text-lg font-semibold tracking-[-0.02em]">Preparando seu painel</p>
        <ul className="flex flex-col gap-3">
          {TAREFAS.map((t, i) => (
            <li key={t} className={cn("flex items-center gap-3 text-sm transition-colors duration-300", i <= feitas ? "text-foreground" : "text-muted-foreground/60")}>
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full border transition-colors duration-300",
                  i < feitas ? "border-foreground bg-foreground text-background" : "border-input",
                )}
              >
                {i < feitas ? <Check className="size-3 animate-in zoom-in-50 duration-200" /> : i === feitas && <LoaderCircle className="size-3 animate-spin" />}
              </span>
              {t}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
