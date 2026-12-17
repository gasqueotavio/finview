import { Campo, estiloInput } from "@/shared/componentes/campos";
import { Input } from "@/shared/ui/input";
import { cn } from "@/shared/utils";

/** Os 6 dígitos do app autenticador (o celular oferece o teclado numérico e o preenchimento). */
export function CampoCodigo({ id, autoFocus }: { id: string; autoFocus?: boolean }) {
  return (
    <Campo rotulo="Código do app autenticador" htmlFor={id}>
      <Input
        id={id}
        name="codigo"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]*"
        maxLength={7}
        placeholder="000000"
        required
        autoFocus={autoFocus}
        className={cn(estiloInput, "dinheiro tracking-[0.2em]")}
      />
    </Campo>
  );
}
