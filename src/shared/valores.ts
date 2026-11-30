import { z } from "zod";

// Aceita "1.234,56", "1234,56", "1.234" (milhar) e "1234.56".
export const paraNumero = (s: string) => {
  if (s.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, "").replace(",", "."));
  return Number(s);
};

export const valorEmReais = z
  .string()
  .trim()
  .min(1, "Informe o valor")
  .transform(paraNumero)
  // Mesmo teto da máscara do campo (MAX_DIGITOS_REAIS) e de numeric(14,2) no banco.
  .pipe(z.number({ error: "Valor inválido" }).positive("O valor deve ser maior que zero").max(999_999_999_999.99, "Valor alto demais"))
  .transform((n) => Math.round(n * 100) / 100);
