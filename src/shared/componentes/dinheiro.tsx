"use client";

import { formatadorDe } from "@/shared/moeda";
import { useMoeda } from "@/shared/componentes/moeda";
import { cn } from "@/shared/utils";

/**
 * Valor em destaque, como nos apps de banco: símbolo da moeda e centavos menores, valor em evidência.
 * O texto completo fica no aria-label para leitores de tela lerem de uma vez.
 */
export function ValorDestaque({ valor, estimado, className }: { valor: number; estimado?: boolean; className?: string }) {
  const formatador = formatadorDe(useMoeda());
  const texto = formatador.format(valor);
  const partes = formatador.formatToParts(valor);
  const simbolo = partes.find((p) => p.type === "currency")?.value ?? "";
  const sinal = partes.some((p) => p.type === "minusSign") ? "-" : "";
  const inteiro = partes
    .filter((p) => p.type === "integer" || p.type === "group")
    .map((p) => p.value)
    .join("");
  const decimal = partes.find((p) => p.type === "decimal")?.value;
  const fracao = partes.find((p) => p.type === "fraction")?.value;

  return (
    <span aria-label={`${estimado ? "aproximadamente " : ""}${texto}`} className={cn("inline-flex items-baseline tabular-nums", className)}>
      <span aria-hidden className="mr-[0.25em] self-start pt-[0.18em] text-[0.42em] font-normal text-muted-foreground">
        {estimado && "≈ "}
        {simbolo}
      </span>
      <span aria-hidden>
        {sinal}
        {inteiro}
      </span>
      {/* Moedas sem centavos (iene, peso chileno...) não têm a parte menor. */}
      {fracao !== undefined && (
        <span aria-hidden className="text-[0.58em] text-muted-foreground">
          {decimal}
          {fracao}
        </span>
      )}
    </span>
  );
}

/** Valor em linha (listas e tabelas). */
export function Valor({ valor, estimado, className }: { valor: number; estimado?: boolean; className?: string }) {
  const texto = formatadorDe(useMoeda()).format(valor);
  return (
    <span className={cn("dinheiro whitespace-nowrap", className)}>
      {estimado && <span className="text-muted-foreground">≈ </span>}
      {texto}
    </span>
  );
}
