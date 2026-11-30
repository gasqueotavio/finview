import { z } from "zod";
import { valorEmReais } from "@/lib/validations/compromisso";

const marcado = z.preprocess((v) => v === "on", z.boolean());

export const rendaSchema = z
  .object({
    descricao: z.string().trim().min(1, "Informe uma descrição").max(120),
    valor: valorEmReais,
    // Todo mês (salário, aluguel recebido) ou uma vez só (13º, freela, restituição)
    recorrente: marcado,
    valorVariavel: marcado,
    jaRecebido: marcado,
    // Recorrente: data do primeiro recebimento (dela saem o mês de início e o dia). Avulso: a data.
    data: z.iso.date("Informe a data"),
  })
  .transform((d) => ({
    ...d,
    valorVariavel: d.recorrente && d.valorVariavel,
    jaRecebido: !d.recorrente && d.jaRecebido,
  }));

export const edicaoRendaSchema = z.object({
  id: z.uuid(),
  descricao: z.string().trim().min(1, "Informe uma descrição").max(120),
  valor: valorEmReais,
  valorVariavel: marcado,
  dia: z.coerce.number({ error: "Informe o dia" }).int().min(1, "Use um dia de 1 a 31").max(31, "Use um dia de 1 a 31"),
});

export const recebimentoSchema = z.object({
  id: z.uuid(),
  valor: valorEmReais,
  data: z.iso.date("Informe a data"),
});

export const edicaoRecebimentoSchema = z.object({
  id: z.uuid(),
  // Só nas entradas avulsas; nas de uma renda a descrição vem da renda.
  descricao: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.string().trim().min(1).max(120).optional()),
  valor: valorEmReais,
  data: z.iso.date("Informe a data"),
});
