"use client";

import { useMemo, useState } from "react";
import { Check, Globe, Search } from "lucide-react";
import { ValorDestaque } from "@/shared/componentes/dinheiro";
import { MOEDAS_PRINCIPAIS, buscarMoedas, listarMoedas, nomeDaMoeda, simboloDaMoeda } from "@/shared/moeda";
import { cn } from "@/shared/utils";
import { Surge, TituloPasso } from "./comum";

const PRINCIPAIS: readonly string[] = MOEDAS_PRINCIPAIS.map((m) => m.codigo);

/**
 * Real, euro, dólar ou outra. Em "Outra moeda" a pessoa digita o nome, o código ou o
 * símbolo e escolhe na lista (só moedas que o app sabe formatar, ISO 4217).
 */
export function PassoMoeda({
  moeda,
  jaUsa,
  aoEscolher,
}: {
  moeda: string | null;
  /** Já tem valores cadastrados: avisa que eles não são convertidos. */
  jaUsa: boolean;
  aoEscolher: (codigo: string | null) => void;
}) {
  const [outra, setOutra] = useState(() => moeda !== null && !PRINCIPAIS.includes(moeda));
  const [busca, setBusca] = useState("");
  const todas = useMemo(() => listarMoedas().filter((m) => !PRINCIPAIS.includes(m.codigo)), []);
  const resultados = useMemo(() => buscarMoedas(busca, todas).slice(0, 6), [busca, todas]);

  function escolherPrincipal(codigo: string) {
    setOutra(false);
    aoEscolher(codigo);
  }

  return (
    <div className="flex flex-col gap-7">
      <TituloPasso
        rotulo="Etapa 1 · Moeda"
        titulo="Em qual moeda você controla seu dinheiro?"
        descricao="É a moeda em que todos os valores vão aparecer para você. Dá para trocar depois em Minha conta."
      />

      <div role="radiogroup" aria-label="Moeda" className="grid grid-cols-2 gap-3">
        {MOEDAS_PRINCIPAIS.map((m, i) => (
          <Surge key={m.codigo} ordem={3 + i}>
            <OpcaoMoeda
              selecionada={!outra && moeda === m.codigo}
              onClick={() => escolherPrincipal(m.codigo)}
              simbolo={simboloDaMoeda(m.codigo)}
              nome={m.nome}
              detalhe={m.codigo}
            />
          </Surge>
        ))}
        <Surge ordem={6}>
          <OpcaoMoeda
            selecionada={outra}
            onClick={() => {
              setOutra(true);
              // Volta a valer só quando escolher uma da lista.
              if (moeda && PRINCIPAIS.includes(moeda)) aoEscolher(null);
            }}
            simbolo={<Globe className="size-5" aria-hidden />}
            nome="Outra moeda"
            detalhe={outra && moeda && !PRINCIPAIS.includes(moeda) ? `${nomeDaMoeda(moeda)} (${moeda})` : "Peso, libra, iene…"}
          />
        </Surge>
      </div>

      {outra && (
        <div className="flex flex-col gap-2 animate-in fade-in slide-in-from-top-2 duration-300 motion-reduce:animate-none">
          <label htmlFor="busca-moeda" className="text-[13px] font-medium">
            Qual moeda?
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              id="busca-moeda"
              autoFocus
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Digite o nome, o código ou o símbolo (ex.: peso argentino, GBP, ¥)"
              autoComplete="off"
              className="h-11 w-full rounded-md border border-input bg-card pr-3 pl-9 text-base outline-none focus-visible:border-foreground/60 focus-visible:ring-3 focus-visible:ring-foreground/10 md:text-sm"
            />
          </div>
          {busca.trim() !== "" &&
            (resultados.length > 0 ? (
              <ul role="listbox" aria-label="Moedas encontradas" className="divide-y overflow-hidden rounded-md border bg-card">
                {resultados.map((m) => (
                  <li key={m.codigo} role="option" aria-selected={moeda === m.codigo}>
                    <button
                      type="button"
                      onClick={() => aoEscolher(m.codigo)}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted",
                        moeda === m.codigo && "bg-muted",
                      )}
                    >
                      <span className="flex items-center gap-3">
                        {/* Sem símbolo próprio (ARS, CHF), o código já aparece à direita. */}
                        <span className="dinheiro w-10 text-muted-foreground">{m.simbolo !== m.codigo ? m.simbolo : ""}</span>
                        {m.nome}
                      </span>
                      <span className="flex items-center gap-2 text-xs text-muted-foreground">
                        {m.codigo}
                        {moeda === m.codigo && <Check className="size-4 text-foreground" aria-hidden />}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-muted-foreground">
                Não encontramos essa moeda. Tente o nome em português (“libra esterlina”) ou o código de 3 letras (“GBP”).
              </p>
            ))}
        </div>
      )}

      {moeda && (
        // Remonta ao trocar de moeda, para a prévia entrar de novo.
        <div
          key={moeda}
          className="flex items-center justify-between gap-4 rounded-lg border border-dashed px-4 py-3 animate-in fade-in zoom-in-95 duration-300 motion-reduce:animate-none"
        >
          <span className="text-[13px] text-muted-foreground">Seus valores vão aparecer assim</span>
          <ValorDestaque valor={1234.56} className="text-2xl font-semibold" />
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        O FinView não converte valores: é só a forma de mostrar. Cadastre tudo na moeda escolhida.
        {jaUsa && " Os valores que você já tem continuam com os mesmos números, só mudam de símbolo."}
      </p>
    </div>
  );
}

function OpcaoMoeda({
  selecionada,
  onClick,
  simbolo,
  nome,
  detalhe,
}: {
  selecionada: boolean;
  onClick: () => void;
  simbolo: React.ReactNode;
  nome: string;
  detalhe: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selecionada}
      onClick={onClick}
      className={cn(
        "relative flex h-full w-full flex-col items-start gap-3 rounded-lg border bg-card p-4 text-left transition-[border-color,box-shadow,transform] active:scale-[0.98]",
        selecionada ? "border-foreground shadow-[0_0_0_1px_var(--foreground)]" : "hover:border-foreground/40",
      )}
    >
      <span className="dinheiro flex h-9 min-w-9 items-center justify-center rounded-md bg-muted px-2 text-base font-medium">{simbolo}</span>
      <span className="flex flex-col">
        <span className="text-sm font-semibold">{nome}</span>
        <span className="text-xs text-muted-foreground">{detalhe}</span>
      </span>
      <span
        className={cn(
          "absolute top-3 right-3 flex size-5 items-center justify-center rounded-full border transition-colors",
          selecionada ? "border-foreground bg-foreground text-background" : "border-input",
        )}
        aria-hidden
      >
        {selecionada && <Check className="size-3 animate-in zoom-in-50 duration-200" />}
      </span>
    </button>
  );
}
