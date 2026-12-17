import { z } from "zod";
import { valorEmReais } from "@/shared/valores";
import { digitosConferem } from "./codigo-pagamento";

const opcional = (v: unknown) => (v === "" || v === null ? undefined : v);

/**
 * Linha digitável do boleto (47 ou 48 números; o código de barras tem 44) ou Pix copia e cola
 * (começa com "000201"). A linha digitável é guardada só com os números, que é o que os
 * aplicativos de banco aceitam colar.
 */
export const codigoPagamento = z.preprocess(
  opcional,
  z
    .string()
    .trim()
    .max(512, "Código longo demais")
    .transform((c) => (/^[\d\s.\-]+$/.test(c) ? c.replace(/\D/g, "") : c))
    .refine((c) => (/^\d+$/.test(c) ? [44, 47, 48].includes(c.length) : c.startsWith("000201")), {
      error: "Cole a linha digitável do boleto (47 ou 48 números) ou o Pix copia e cola",
      abort: true,
    })
    .refine(digitosConferem, {
      error: "Os dígitos do código não conferem. Copie de novo ou confira se algum número foi digitado errado",
    })
    .optional(),
);

export const codigoPagamentoSchema = z.object({ id: z.uuid(), codigo: codigoPagamento });

export const pagamentoSchema = z.object({
  id: z.uuid(),
  valorPago: valorEmReais,
  dataPagamento: z.iso.date("Informe a data do pagamento"),
});

export const valorRealSchema = z.object({
  id: z.uuid(),
  valor: valorEmReais,
});

export const avulsoSchema = z
  .object({
    descricao: z.string().trim().min(1, "Informe uma descrição").max(120),
    categoriaId: z.preprocess(opcional, z.uuid().optional()),
    valor: valorEmReais,
    dataVencimento: z.iso.date("Informe a data"),
    jaPago: z.preprocess((v) => v === "on", z.boolean()),
    dataPagamento: z.preprocess(opcional, z.iso.date().optional()),
    observacao: z.preprocess(opcional, z.string().trim().max(500).optional()),
    codigo: codigoPagamento,
    // No cartão, dataVencimento é a data da compra; o vencimento vem da fatura.
    cartaoId: z.preprocess(opcional, z.uuid().optional()),
  })
  // Gasto no cartão nunca nasce pago: é pago junto com a fatura.
  .transform((d) => ({ ...d, dataPagamento: d.jaPago && !d.cartaoId ? (d.dataPagamento ?? d.dataVencimento) : undefined }));

export const quitacaoSchema = z.object({
  compromissoId: z.uuid(),
  valor: valorEmReais,
  data: z.iso.date("Informe a data da quitação"),
});

export const edicaoAvulsoSchema = z.object({
  id: z.uuid(),
  descricao: z.string().trim().min(1, "Informe uma descrição").max(120),
  categoriaId: z.preprocess(opcional, z.uuid().optional()),
  valor: valorEmReais,
  data: z.iso.date("Informe a data"),
  observacao: z.preprocess(opcional, z.string().trim().max(500).optional()),
  // O código para pagamento tem ação própria (definirCodigoPagamento), não passa por aqui.
});
