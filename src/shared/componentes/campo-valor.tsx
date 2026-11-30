"use client";

import { useRef, useState } from "react";
import { SeloIA } from "@/shared/componentes/campos";
import { completarCentavos, mascararValor, normalizarValorColado } from "@/shared/formato";
import { cn } from "@/shared/utils";

function valorInicial(defaultValue?: string) {
  if (!defaultValue) return "";
  const mascarado = mascararValor(normalizarValorColado(defaultValue));
  return mascarado ? completarCentavos(mascarado) : "";
}

/** Posição no texto mascarado logo depois do n-ésimo dígito ou vírgula (os pontos de milhar não contam). */
function posicaoApos(texto: string, significativos: number) {
  if (significativos <= 0) return 0;
  let vistos = 0;
  for (let i = 0; i < texto.length; i++) {
    if (/[\d,]/.test(texto[i]) && ++vistos === significativos) return i + 1;
  }
  return texto.length;
}

/**
 * Valor em destaque no topo do formulário, alinhado à esquerda como num extrato.
 * Máscara de reais enquanto digita ("3500" → "3.500") e centavos completados ao sair do campo.
 */
export function CampoValor({
  id,
  name,
  rotulo,
  defaultValue,
  erro,
  autoFocus,
  destaque,
}: {
  id: string;
  name: string;
  rotulo: string;
  defaultValue?: string;
  erro?: string;
  autoFocus?: boolean;
  /** Valor sugerido pela IA (ver Campo). */
  destaque?: boolean;
}) {
  const [texto, setTexto] = useState(() => valorInicial(defaultValue));
  const ref = useRef<HTMLInputElement>(null);

  // Aplica a máscara e devolve o cursor para junto do que a pessoa digitou.
  function aplicar(bruto: string, cursor: number) {
    const mascarado = mascararValor(bruto);
    const el = ref.current;
    if (mascarado === null) {
      // Passou do limite: ignora a tecla e mantém o cursor onde estava.
      const voltar = Math.max(0, cursor - (bruto.length - texto.length));
      setTexto(texto);
      requestAnimationFrame(() => el?.setSelectionRange(voltar, voltar));
      return;
    }
    const significativos = bruto.slice(0, cursor).replace(/[^\d,]/g, "").length;
    const posicao = posicaoApos(mascarado, significativos);
    setTexto(mascarado);
    requestAnimationFrame(() => {
      if (el && document.activeElement === el) el.setSelectionRange(posicao, posicao);
    });
  }

  // Valores longos diminuem a fonte para caber na tela do celular.
  const tamanho = texto.length <= 10 ? "text-[40px]" : texto.length <= 14 ? "text-[32px]" : "text-[26px]";

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="flex items-center text-[13px] font-medium">
        {rotulo}
        {destaque && <SeloIA />}
      </label>
      <div
        className={cn(
          "flex items-baseline gap-2 border-b border-input pb-2 transition-colors focus-within:border-foreground",
          destaque && "border-b-2 border-alerta/70",
          erro && "border-critico focus-within:border-critico",
        )}
      >
        <span className="text-xl text-muted-foreground">R$</span>
        <input
          ref={ref}
          id={id}
          name={name}
          required
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={texto}
          onChange={(e) => aplicar(e.target.value, e.target.selectionStart ?? e.target.value.length)}
          onPaste={(e) => {
            e.preventDefault();
            const el = e.currentTarget;
            const colado = normalizarValorColado(e.clipboardData.getData("text"));
            const inicio = el.selectionStart ?? texto.length;
            const fim = el.selectionEnd ?? texto.length;
            aplicar(texto.slice(0, inicio) + colado + texto.slice(fim), inicio + colado.length);
          }}
          onBlur={() => setTexto((atual) => completarCentavos(atual))}
          autoFocus={autoFocus}
          aria-invalid={Boolean(erro)}
          className={cn(
            "h-[44px] w-full min-w-0 bg-transparent leading-none font-medium tracking-[-0.035em] tabular-nums outline-none placeholder:text-muted-foreground/35 aria-invalid:text-critico",
            tamanho,
          )}
        />
      </div>
      {erro && <p className="text-xs text-critico">{erro}</p>}
    </div>
  );
}
