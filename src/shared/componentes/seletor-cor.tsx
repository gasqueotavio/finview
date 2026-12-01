import { Check } from "lucide-react";

/** Paleta de cores como botões de opção (envia `name` = "#rrggbb"). Use com `key` para trocar o padrão. */
export function SeletorCor({
  cores,
  padrao,
  erro,
  name = "cor",
}: {
  cores: readonly string[];
  padrao: string;
  erro?: string;
  name?: string;
}) {
  // Uma cor fora da paleta (vinda do banco) continua disponível.
  const opcoes = cores.includes(padrao) ? cores : [padrao, ...cores];

  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-[13px] font-medium">Cor</legend>
      <div className="flex flex-wrap gap-2">
        {opcoes.map((cor) => (
          <label key={cor} className="cursor-pointer">
            <input type="radio" name={name} value={cor} defaultChecked={cor === padrao} className="peer sr-only" />
            <span className="sr-only">{cor}</span>
            <span
              aria-hidden
              className="flex size-8 items-center justify-center rounded-md ring-offset-2 ring-offset-background transition-shadow peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-foreground/40 [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100"
              style={{ backgroundColor: cor }}
            >
              <Check className="size-4 text-white drop-shadow" strokeWidth={3} />
            </span>
          </label>
        ))}
      </div>
      {erro && <p className="text-xs text-critico">{erro}</p>}
    </fieldset>
  );
}
