// O que gravar ao editar um gasto avulso. Puro: a ação usa e os testes conferem.
//
// Num gasto já pago, o formulário mostra o VALOR PAGO e a DATA DE VENCIMENTO. Antes, salvar
// gravava o mesmo número no previsto e no pago, e a mesma data no vencimento e no pagamento:
// um gasto de R$ 100 pago com R$ 105 noutro dia perdia o previsto e o dia real do pagamento,
// mesmo quando a pessoa só queria corrigir a descrição.
// Regra: o que era igual continua igual; o que era diferente preserva o pagamento real.

export type EstadoAtual = {
  status: string;
  valor: number;
  valorPago: number | null;
  dataVencimento: string;
  dataPagamento: string | null;
};

export function camposDaEdicao(atual: EstadoAtual, novo: { valor: number; data: string }) {
  if (atual.status !== "pago") return { valor: novo.valor, data_vencimento: novo.data };

  const mesmoValor = atual.valorPago === null || atual.valorPago === atual.valor;
  const mesmaData = atual.dataPagamento === null || atual.dataPagamento === atual.dataVencimento;
  return {
    valor_pago: novo.valor,
    // O campo mostra o valor pago: o previsto só acompanha se os dois eram iguais.
    ...(mesmoValor && { valor: novo.valor }),
    data_vencimento: novo.data,
    // O campo mostra o vencimento: o dia do pagamento só acompanha se os dois eram iguais.
    ...(mesmaData && { data_pagamento: novo.data }),
  };
}
