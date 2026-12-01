/** Para comparar e buscar textos sem diferenciar maiúsculas, acentos e espaços repetidos ("Saúde " = "saude"). */
export function normalizarTexto(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("pt-BR");
}
