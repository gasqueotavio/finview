"use client";

import { useRef, useState } from "react";
import { SeloIA } from "@/shared/componentes/campos";
import { useSimboloMoeda } from "@/shared/componentes/moeda";
import { completarCentavos, mascararValor, normalizarValorColado } from "@/shared/formato";
import { Input } from "@/shared/ui/input";
import { cn } from "@/shared/utils";

/** Um valor vindo de fora ("3500,00", "3500.5", 3500) já no formato da máscara: "3.500,00". */
export function valorMascarado(valor?: string | number | null) {
  if (valor === undefined || valor === null || valor === "") return "";
  const texto = typeof valor === "number" ? valor.toFixed(2).replace(".", ",") : valor;
  const mascarado = mascararValor(normalizarValorColado(texto));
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
 * Máscara de reais enquanto digita ("3500" → "3.500"), centavos completados ao sair do campo
 * e colagem de "R$ 3.500,50" ou "3500.50". Devolve as props para espalhar no <input>.
 */
function useMascaraValor(texto: string, mudar: (novo: string) => void) {
  const ref = useRef<HTMLInputElement>(null);

  // Aplica a máscara e devolve o cursor para junto do que a pessoa digitou.
  function aplicar(bruto: string, cursor: number) {
    const mascarado = mascararValor(bruto);
    const el = ref.current;
    if (mascarado === null) {
      // Passou do limite: ignora a tecla e mantém o cursor onde estava.
      const voltar = Math.max(0, cursor - (bruto.length - texto.length));
      mudar(texto);
      requestAnimationFrame(() => el?.setSelectionRange(voltar, voltar));
      return;
    }
    const significativos = bruto.slice(0, cursor).replace(/[^\d,]/g, "").length;
    const posicao = posicaoApos(mascarado, significativos);
    mudar(mascarado);
    requestAnimationFrame(() => {
      if (el && document.activeElement === el) el.setSelectionRange(posicao, posicao);
    });
  }

  return {
    ref,
    value: texto,
    inputMode: "decimal" as const,
    autoComplete: "off",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => aplicar(e.target.value, e.target.selectionStart ?? e.target.value.length),
    onPaste: (e: React.ClipboardEvent<HTMLInputElement>) => {
      e.preventDefault();
      const el = e.currentTarget;
      const colado = normalizarValorColado(e.clipboardData.getData("text"));
      const inicio = el.selectionStart ?? texto.length;
      const fim = el.selectionEnd ?? texto.length;
      aplicar(texto.slice(0, inicio) + colado + texto.slice(fim), inicio + colado.length);
    },
    onBlur: () => mudar(completarCentavos(texto)),
  };
}

type PropsInputValor = Omit<
  React.ComponentProps<typeof Input>,
  "value" | "defaultValue" | "onChange" | "onPaste" | "onBlur" | "inputMode" | "type"
> & {
  /** Valor inicial (modo não controlado). */
  defaultValue?: string;
  /** Modo controlado: o formulário guarda o texto (já mascarado) e reage a cada mudança. */
  value?: string;
  onValueChange?: (texto: string) => void;
};

/** Campo de valor em reais do tamanho dos demais campos, com a mesma máscara do CampoValor. */
export function InputValor({ defaultValue, value, onValueChange, ...props }: PropsInputValor) {
  const [interno, setInterno] = useState(() => valorMascarado(defaultValue));
  const controlado = value !== undefined;
  const texto = controlado ? value : interno;
  const mascara = useMascaraValor(texto, (novo) => {
    if (!controlado) setInterno(novo);
    onValueChange?.(novo);
  });

  return <Input placeholder="0,00" {...props} {...mascara} />;
}

/** Valor em destaque no topo do formulário, alinhado à esquerda como num extrato. */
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
  const [texto, setTexto] = useState(() => valorMascarado(defaultValue));
  const mascara = useMascaraValor(texto, setTexto);
  const simbolo = useSimboloMoeda();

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
        <span className="text-xl text-muted-foreground">{simbolo}</span>
        <input
          {...mascara}
          id={id}
          name={name}
          required
          placeholder="0,00"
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
