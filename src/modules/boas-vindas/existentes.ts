// O que a pessoa já tinha cadastrado antes das boas-vindas (contas de antes delas).
// As boas-vindas só mostram isso: não alteram nem apagam nada.

export type RendaExistente = { descricao: string; valor: number; dia: number; variavel: boolean };

export type CompromissoExistente = {
  descricao: string;
  /** Valor de cada cobrança (parcela, mensalidade). */
  valor: number;
  variavel: boolean;
  /** Só os mensais entram na conta de "quanto sobra por mês" do resumo. */
  mensal: boolean;
};

export type Existentes = {
  rendas: RendaExistente[];
  compromissos: CompromissoExistente[];
  /** Chaves do catálogo já cadastradas ("aluguel"...), para marcar os atalhos. */
  modelos: string[];
};

export const SEM_EXISTENTES: Existentes = { rendas: [], compromissos: [], modelos: [] };

export const temExistentes = (e: Existentes) => e.rendas.length > 0 || e.compromissos.length > 0;
