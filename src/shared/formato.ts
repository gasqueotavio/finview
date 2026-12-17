import { MOEDA_PADRAO, formatadorDe } from "./moeda";

const data = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" });

/** Valor na moeda da pessoa (código ISO, ver shared/moeda.ts); sem moeda, em reais. */
export function formatarMoeda(valor: number, moeda: string = MOEDA_PADRAO): string {
  return formatadorDe(moeda).format(valor);
}

/** Data de hoje no fuso de Brasília, em "AAAA-MM-DD" (o servidor da Vercel roda em UTC). */
export function hojeEmBrasilia(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

// Datas do banco chegam como "AAAA-MM-DD"; interpretamos em UTC para não mudar o dia.
export function formatarData(iso: string): string {
  return data.format(new Date(`${iso}T00:00:00Z`));
}

/** Diferença em dias entre duas datas "AAAA-MM-DD" (positivo = `ate` no futuro). */
export function diasEntre(de: string, ate: string): number {
  return Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000);
}

/** "Atrasada há 3 dias", "Vence hoje", "Vence em 5 dias"... */
export function prazoRelativo(vencimento: string, hoje: string): string {
  const d = diasEntre(hoje, vencimento);
  if (d < -1) return `Atrasada há ${-d} dias`;
  if (d === -1) return "Atrasada desde ontem";
  if (d === 0) return "Vence hoje";
  if (d === 1) return "Vence amanhã";
  if (d <= 7) return `Vence em ${d} dias`;
  return `Vence ${vencimento.slice(8, 10)}/${vencimento.slice(5, 7)}`;
}

/** Dígitos antes da vírgula: até 999.999.999.999,99, o máximo de numeric(14,2) no banco. */
export const MAX_DIGITOS_REAIS = 12;

/**
 * Máscara de valor em reais enquanto a pessoa digita: "3500" → "3.500", "3500,5" → "3.500,5".
 * Os pontos são sempre de milhar (a máscara os coloca sozinha); a primeira vírgula separa os
 * centavos (no máximo 2). Devolve null se passar de MAX_DIGITOS_REAIS antes da vírgula.
 */
export function mascararValor(texto: string): string | null {
  const virgula = texto.indexOf(",");
  const parteInteira = (virgula === -1 ? texto : texto.slice(0, virgula)).replace(/\D/g, "");
  const centavos = virgula === -1 ? null : texto.slice(virgula + 1).replace(/\D/g, "").slice(0, 2);

  let inteiros = parteInteira.replace(/^0+(?=\d)/, "");
  if (inteiros.length > MAX_DIGITOS_REAIS) return null;
  if (centavos !== null && inteiros === "") inteiros = "0";

  const comMilhar = inteiros.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return centavos === null ? comMilhar : `${comMilhar},${centavos}`;
}

/** Ao sair do campo, completa os centavos: "3.500" → "3.500,00", "3.500,5" → "3.500,50". */
export function completarCentavos(mascarado: string): string {
  if (mascarado === "") return "";
  const [inteiros, centavos = ""] = mascarado.split(",");
  return `${inteiros || "0"},${centavos.padEnd(2, "0")}`;
}

/** Texto colado de outro lugar: "R$ 3.500,50", "3500.50" (ponto decimal, como em planilhas e no Pix). */
export function normalizarValorColado(texto: string): string {
  const limpo = texto.replace(/[^\d.,]/g, "");
  // Sem vírgula e com um único ponto seguido de 1 ou 2 dígitos no fim: o ponto é decimal.
  if (!limpo.includes(",") && /^\d+\.\d{1,2}$/.test(limpo)) return limpo.replace(".", ",");
  return limpo;
}

/** Soma meses a uma data "AAAA-MM-DD", ajustando para o último dia do mês (31/01 + 1 = 28/02), como o Postgres. */
export function somarMeses(iso: string, meses: number): string {
  const [ano, mes, dia] = iso.split("-").map(Number);
  const alvo = new Date(Date.UTC(ano, mes - 1 + meses, 1));
  const ultimoDia = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(dia, ultimoDia));
  return alvo.toISOString().slice(0, 10);
}

/**
 * Máscara de porcentagem enquanto digita: só números e uma vírgula ("1.49" vira "1,49"),
 * até 3 dígitos inteiros e 4 decimais (taxa ao mês como 0,8735; rendimento como 10,5).
 * Diferente da de reais: sem milhar e sem completar casas.
 */
export function mascararPorcentagem(texto: string): string {
  const limpo = texto.replace(/\./g, ",").replace(/[^\d,]/g, "");
  const [inteiro, ...resto] = limpo.split(",");
  const parteInteira = inteiro.replace(/^0+(?=\d)/, "").slice(0, 3);
  if (resto.length === 0) return parteInteira;
  return `${parteInteira || "0"},${resto.join("").slice(0, 4)}`;
}
