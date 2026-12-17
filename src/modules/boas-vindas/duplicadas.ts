// Evita cadastrar de novo o que a pessoa já tem (quem já usava o FinView também passa
// pelas boas-vindas). Puro: o assistente e a ação usam, os testes conferem.

/** "Água  e Esgoto " → "agua e esgoto": sem acento, caixa ou espaços sobrando. */
export function normalizarDescricao(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Descrições novas que repetem uma já cadastrada ou outra nova da mesma lista.
 * Devolve as repetidas, como a pessoa digitou (sem repetir na resposta).
 */
export function descricoesRepetidas(novas: string[], existentes: string[]): string[] {
  const vistas = new Set(existentes.map(normalizarDescricao));
  const repetidas = new Map<string, string>();
  for (const d of novas) {
    const n = normalizarDescricao(d);
    if (vistas.has(n)) repetidas.set(n, repetidas.get(n) ?? d);
    vistas.add(n);
  }
  return [...repetidas.values()];
}
