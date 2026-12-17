import { z } from "zod";
import { moedaValida } from "@/shared/moeda";
import { valorEmReais } from "@/shared/valores";

// O que o assistente de boas-vindas manda no fim (resumo confirmado). Valores chegam como o
// texto da máscara ("3.500,00"), validados como nos outros formulários.

const descricao = z.string().trim().min(1, "Informe uma descrição").max(120, "Use até 120 caracteres");
const dia = z.coerce.number({ error: "Informe o dia" }).int().min(1, "Use um dia de 1 a 31").max(31, "Use um dia de 1 a 31");

export const rendaInicialSchema = z.object({
  descricao,
  valor: valorEmReais,
  dia,
  variavel: z.boolean().default(false),
});

export const TIPOS_INICIAIS = ["fixo", "assinatura", "parcelamento"] as const;

export const compromissoInicialSchema = z
  .object({
    modelo: z.string().max(64).optional(),
    descricao,
    valor: valorEmReais,
    dia,
    tipo: z.enum(TIPOS_INICIAIS),
    variavel: z.boolean().default(false),
    parcelaAtual: z.coerce.number().int().min(1).max(600).optional(),
    totalParcelas: z.coerce.number().int().min(1).max(600).optional(),
  })
  .superRefine((c, ctx) => {
    if (c.tipo !== "parcelamento") return;
    if (!c.totalParcelas) {
      ctx.addIssue({ code: "custom", path: ["totalParcelas"], message: "Informe o total de parcelas" });
    } else if ((c.parcelaAtual ?? 1) > c.totalParcelas) {
      ctx.addIssue({ code: "custom", path: ["parcelaAtual"], message: "A parcela deste mês não pode passar do total" });
    }
  });

export const boasVindasSchema = z.object({
  moeda: z.string().refine(moedaValida, "Escolha uma moeda da lista"),
  rendas: z.array(rendaInicialSchema).max(20, "Cadastre até 20 rendas aqui; as demais, depois em Renda"),
  compromissos: z.array(compromissoInicialSchema).max(60, "Cadastre até 60 contas aqui; as demais, depois em Compromissos"),
  // Releitura dos Termos e da Política nas boas-vindas: obrigatória.
  aceite: z.literal(true, { error: "Leia e aceite os Termos de Uso e a Política de Privacidade para continuar" }),
});

export type RendaInicial = z.input<typeof rendaInicialSchema>;
export type CompromissoInicial = z.input<typeof compromissoInicialSchema>;
export type DadosBoasVindas = z.input<typeof boasVindasSchema>;
