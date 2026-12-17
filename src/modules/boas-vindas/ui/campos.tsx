"use client";

import { InputValor } from "@/shared/componentes/campo-valor";
import { useSimboloMoeda } from "@/shared/componentes/moeda";
import { Input } from "@/shared/ui/input";
import { estiloInput } from "@/shared/componentes/campos";
import { cn } from "@/shared/utils";

/** Valor com o símbolo da moeda escolhida à esquerda (InputValor, com a máscara de sempre). */
export function CampoDinheiro({
  id,
  value,
  onValueChange,
  invalido,
}: {
  id: string;
  value: string;
  onValueChange: (v: string) => void;
  invalido?: boolean;
}) {
  const simbolo = useSimboloMoeda();
  return (
    <div className="flex items-center gap-2">
      <span className="dinheiro shrink-0 text-sm text-muted-foreground">{simbolo}</span>
      <InputValor id={id} value={value} onValueChange={onValueChange} aria-invalid={invalido} className={estiloInput} />
    </div>
  );
}

/** Dia do mês (1 a 31), só números. */
export function CampoDia({
  id,
  value,
  onChange,
  invalido,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  invalido?: boolean;
}) {
  return (
    <Input
      id={id}
      inputMode="numeric"
      autoComplete="off"
      maxLength={2}
      placeholder="5"
      value={value}
      aria-invalid={invalido}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 2))}
      className={cn(estiloInput, "w-20")}
    />
  );
}
