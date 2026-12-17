// Datas da configuração inicial. Puro: a ação usa e os testes conferem.

/** Dia `dia` do mês de `hoje` ("AAAA-MM-DD"); 29 a 31 caem no último dia dos meses curtos. */
export function diaNoMes(hoje: string, dia: number): string {
  const [ano, mes] = hoje.split("-").map(Number);
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return `${hoje.slice(0, 7)}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
}

/** Já passou neste mês: na configuração inicial, entra como pago (conta) ou recebido (renda). */
export function jaPassou(hoje: string, dia: number): boolean {
  return diaNoMes(hoje, dia) < hoje;
}
