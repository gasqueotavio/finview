import { z } from "zod";

export const MAX_NOME_CATEGORIA = 40;

export const categoriaSchema = z.object({
  nome: z.string().trim().min(1, "Informe um nome").max(MAX_NOME_CATEGORIA, `Use até ${MAX_NOME_CATEGORIA} caracteres`),
  // Mesmo formato do check no banco (categorias.cor).
  cor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Escolha uma cor"),
});

export const edicaoCategoriaSchema = categoriaSchema.extend({ id: z.uuid() });

/** Para comparar nomes sem diferenciar maiúsculas, acentos e espaços repetidos ("Saúde" = "saude "). */
export function normalizarNome(nome: string) {
  return nome
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("pt-BR");
}
