import { z } from "zod";
import { valorEmReais } from "@/shared/valores";

export const MAX_NOME_CARTAO = 40;

const dia = (rotulo: string) =>
  z.coerce.number({ error: `Informe o dia de ${rotulo}` }).int().min(1, "Use um dia de 1 a 31").max(31, "Use um dia de 1 a 31");

export const cartaoSchema = z
  .object({
    nome: z.string().trim().min(1, "Informe um apelido").max(MAX_NOME_CARTAO, `Use até ${MAX_NOME_CARTAO} caracteres`),
    diaFechamento: dia("fechamento"),
    diaVencimento: dia("vencimento"),
    cor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Escolha uma cor"),
  })
  .refine((d) => d.diaFechamento !== d.diaVencimento, {
    path: ["diaVencimento"],
    error: "O vencimento cai em outro dia que o fechamento",
  });

export const edicaoCartaoSchema = cartaoSchema.and(z.object({ id: z.uuid() }));

const opcional = (v: unknown) => (v === "" || v === null ? undefined : v);

export const pagamentoFaturaSchema = z.object({
  cartaoId: z.uuid(),
  vencimento: z.iso.date(),
  data: z.iso.date("Informe a data do pagamento"),
  // Vazio: paga a soma dos itens. Maior que a soma: a diferença vira ajuste.
  valorPago: z.preprocess(opcional, valorEmReais.optional()),
});

export const faturaSchema = z.object({ cartaoId: z.uuid(), vencimento: z.iso.date() });
