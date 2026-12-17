"use client";

import { createContext, useCallback, useContext } from "react";
import { formatarMoeda } from "@/shared/formato";
import { MOEDA_PADRAO, simboloDaMoeda } from "@/shared/moeda";

// Moeda da pessoa logada, para os componentes do navegador. O layout das telas logadas
// lê o perfil no servidor e envolve as páginas com o MoedaProvider.
const ContextoMoeda = createContext<string>(MOEDA_PADRAO);

export function MoedaProvider({ moeda, children }: { moeda: string; children: React.ReactNode }) {
  return <ContextoMoeda.Provider value={moeda}>{children}</ContextoMoeda.Provider>;
}

/** Código ISO da moeda da pessoa ("BRL" fora do provider). */
export function useMoeda() {
  return useContext(ContextoMoeda);
}

/** formatarMoeda já com a moeda da pessoa. */
export function useFormatarMoeda() {
  const moeda = useMoeda();
  return useCallback((valor: number) => formatarMoeda(valor, moeda), [moeda]);
}

/** "R$", "€", "US$"... para prefixar campos de valor. */
export function useSimboloMoeda() {
  return simboloDaMoeda(useMoeda());
}
