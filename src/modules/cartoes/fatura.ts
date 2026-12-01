// Em que fatura uma compra cai. Regras usadas pelos bancos no Brasil:
// - A fatura fecha no dia de fechamento. Compra até o dia anterior entra nela; compra no
//   próprio dia do fechamento ou depois já vai para a próxima (por isso o "melhor dia de
//   compra" é o dia do fechamento).
// - A fatura vence no dia de vencimento seguinte ao fechamento: no mesmo mês, se o dia de
//   vencimento vem depois do de fechamento (fecha 3, vence 10); senão, no mês seguinte
//   (fecha 25, vence 5).
// - Dia que não existe no mês (31 em abril, 30 em fevereiro) vira o último dia do mês.

/** "AAAA-MM-DD" do dia `dia` no mês (ano, mês 1-12), limitado ao último dia do mês. */
function diaNoMes(ano: number, mes: number, dia: number) {
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return new Date(Date.UTC(ano, mes - 1, Math.min(dia, ultimo))).toISOString().slice(0, 10);
}

/** Soma meses a (ano, mês) e devolve [ano, mês]. */
function somarMes(ano: number, mes: number, meses: number): [number, number] {
  const total = ano * 12 + (mes - 1) + meses;
  return [Math.floor(total / 12), (total % 12) + 1];
}

export type DiasDoCartao = { diaFechamento: number; diaVencimento: number };

/** Fechamento e vencimento da fatura em que cai uma compra feita em `dataCompra` ("AAAA-MM-DD"). */
export function faturaDaCompra(dataCompra: string, { diaFechamento, diaVencimento }: DiasDoCartao) {
  const [ano, mes] = dataCompra.split("-").map(Number);
  const fechamentoDoMes = diaNoMes(ano, mes, diaFechamento);
  // Compra antes do fechamento deste mês: fatura que fecha neste mês. Senão, a do próximo.
  const [anoF, mesF] = dataCompra < fechamentoDoMes ? [ano, mes] : somarMes(ano, mes, 1);
  const fechamento = diaNoMes(anoF, mesF, diaFechamento);
  const [anoV, mesV] = diaVencimento > diaFechamento ? [anoF, mesF] : somarMes(anoF, mesF, 1);
  return { fechamento, vencimento: diaNoMes(anoV, mesV, diaVencimento) };
}

/** Atalho: só o vencimento (é a data em que o gasto pesa no mês). */
export const vencimentoDaCompra = (dataCompra: string, dias: DiasDoCartao) => faturaDaCompra(dataCompra, dias).vencimento;

/** Fechamento da fatura que vence em `vencimento` (para mostrar "fecha em ..."). */
export function fechamentoDaFatura(vencimento: string, { diaFechamento, diaVencimento }: DiasDoCartao) {
  const [ano, mes] = vencimento.split("-").map(Number);
  const [anoF, mesF] = diaVencimento > diaFechamento ? [ano, mes] : somarMes(ano, mes, -1);
  return diaNoMes(anoF, mesF, diaFechamento);
}

/** A fatura ainda aceita compras (não fechou) em `hoje`. */
export const faturaAberta = (vencimento: string, dias: DiasDoCartao, hoje: string) => hoje < fechamentoDaFatura(vencimento, dias);

/** Próximo dia de vencimento do cartão a partir de `hoje` (o próprio hoje, se vence hoje). */
export function proximoVencimento(hoje: string, { diaVencimento }: Pick<DiasDoCartao, "diaVencimento">) {
  const [ano, mes] = hoje.split("-").map(Number);
  const desteMes = diaNoMes(ano, mes, diaVencimento);
  if (desteMes >= hoje) return desteMes;
  const [anoP, mesP] = somarMes(ano, mes, 1);
  return diaNoMes(anoP, mesP, diaVencimento);
}
