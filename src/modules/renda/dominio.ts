// Tipos e cálculos puros de renda (rodam no servidor e no navegador).

export type Renda = {
  id: string;
  descricao: string;
  valor: number;
  valorVariavel: boolean;
  dia: number;
  /** Primeiro mês com recebimento, "AAAA-MM-01". */
  inicio: string;
  encerradaEm: string | null;
};

export type Recebimento = {
  id: string;
  /** null = recebimento avulso. */
  rendaId: string | null;
  descricao: string;
  valor: number;
  valorEstimado: boolean;
  dataPrevista: string;
  dataRecebimento: string | null;
  valorRecebido: number | null;
};

export type ResumoRenda = {
  /** O que entra no mês: o recebido conta pelo valor real, o resto pelo previsto. */
  previsto: number;
  recebido: number;
  aReceber: number;
  temEstimativa: boolean;
};

/** Soma o que entra no mês. Em centavos, para não acumular erro de ponto flutuante. */
export function resumirRenda(recebimentos: Recebimento[]): ResumoRenda {
  const emCentavos = (n: number) => Math.round(n * 100);
  let previsto = 0;
  let recebido = 0;
  for (const r of recebimentos) {
    if (r.valorRecebido !== null) {
      previsto += emCentavos(r.valorRecebido);
      recebido += emCentavos(r.valorRecebido);
    } else {
      previsto += emCentavos(r.valor);
    }
  }
  return {
    previsto: previsto / 100,
    recebido: recebido / 100,
    aReceber: (previsto - recebido) / 100,
    temEstimativa: recebimentos.some((r) => r.valorEstimado && r.valorRecebido === null),
  };
}
