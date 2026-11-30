"use client";

import { useState } from "react";
import { mascararPorcentagem } from "@/shared/formato";
import { Input } from "@/shared/ui/input";
import { cn } from "@/shared/utils";

type Props = Omit<React.ComponentProps<typeof Input>, "value" | "defaultValue" | "onChange" | "type"> & {
  defaultValue?: string;
  /** Uso controlado (quando a tela recalcula algo a cada mudança). */
  value?: string;
  onValueChange?: (texto: string) => void;
};

/** Campo de porcentagem com máscara ("1,49") e o "%" fixo no fim. Envia o texto mascarado. */
export function InputPorcentagem({ defaultValue = "", value, onValueChange, className, ...props }: Props) {
  const [interno, setInterno] = useState(() => mascararPorcentagem(defaultValue));
  const texto = value ?? interno;

  return (
    <div className="relative">
      <Input
        {...props}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={texto}
        onChange={(e) => {
          const novo = mascararPorcentagem(e.target.value);
          if (value === undefined) setInterno(novo);
          onValueChange?.(novo);
        }}
        className={cn("pr-7", className)}
      />
      <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
        %
      </span>
    </div>
  );
}
