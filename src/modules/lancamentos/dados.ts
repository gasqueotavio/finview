import "server-only";
import { getUsuario } from "@/shared/sessao";
import { decifrar, decifrarOpcional } from "@/shared/crypto";
import { createClient } from "@/shared/db/server";
import type { LinhaLancamento } from "@/shared/db/views";
import { combinaComTexto, type FiltrosHistorico } from "./historico";
import { comprovantesPorLancamento, type Comprovante } from "./comprovantes";
import { erroDoBanco } from "@/shared/db/erro";

export type Situacao = "pendente" | "pago" | "cancelado" | "atrasado";

export type Lancamento = {
  id: string;
  tipo: "avulso" | "parcela" | "quitacao";
  compromissoId: string | null;
  categoriaId: string | null;
  descricao: string;
  observacao: string | null;
  valor: number;
  valorEstimado: boolean;
  valorPago: number | null;
  dataVencimento: string;
  dataPagamento: string | null;
  numeroParcela: number | null;
  /** Total de parcelas do compromisso (financiamentos, parcelamentos...); null se não tem prazo. */
  totalParcelas: number | null;
  /** Só em contas anuais: a parcela pertence a este ano. */
  anoReferencia: number | null;
  situacao: Situacao;
  /** Linha digitável do boleto ou Pix copia e cola. */
  codigoPagamento: string | null;
  comprovantes: Comprovante[];
  /** Gasto no cartão: entra na fatura que vence em dataVencimento. */
  cartaoId: string | null;
  /** Só no cartão: quando a compra foi feita. */
  dataCompra: string | null;
  /** Diferença entre o valor pago da fatura e a soma dos gastos (juros, anuidade...). */
  ajusteFatura: boolean;
};

export type ResumoMensal = {
  totalPrevisto: number;
  totalPago: number;
  totalPendente: number;
  totalAtrasado: number;
};

function intervaloDoMes(ano: number, mes: number) {
  const inicio = new Date(Date.UTC(ano, mes - 1, 1)).toISOString().slice(0, 10);
  const fim = new Date(Date.UTC(ano, mes, 1)).toISOString().slice(0, 10);
  return { inicio, fim };
}

const COLUNAS =
  "id, tipo, compromisso_id, categoria_id, descricao_enc, observacao_enc, codigo_pagamento_enc, cartao_id, data_compra, ajuste_fatura, valor, valor_estimado, valor_pago, data_vencimento, data_pagamento, numero_parcela, ano_referencia, situacao";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Decifra as linhas da view e completa o total de parcelas (para exibir "3/10"). */
async function paraLancamentos(supabase: Supabase, linhas: LinhaLancamento[], userId: string): Promise<Lancamento[]> {
  const idsCompromissos = [...new Set(linhas.map((l) => l.compromisso_id).filter((id): id is string => id !== null))];
  const totais = new Map<string, number | null>();
  if (idsCompromissos.length > 0) {
    const { data: compromissos, error: erroCompromissos } = await supabase
      .from("compromissos")
      .select("id, total_parcelas")
      .in("id", idsCompromissos);
    if (erroCompromissos) throw erroDoBanco(erroCompromissos);
    for (const c of compromissos) totais.set(c.id, c.total_parcelas);
  }
  const comprovantes = await comprovantesPorLancamento(supabase, linhas.map((l) => l.id), userId);

  return linhas.map((l) => ({
    id: l.id,
    tipo: l.tipo,
    compromissoId: l.compromisso_id,
    categoriaId: l.categoria_id,
    descricao: decifrar(l.descricao_enc, userId),
    observacao: decifrarOpcional(l.observacao_enc, userId),
    valor: Number(l.valor),
    valorEstimado: l.valor_estimado,
    valorPago: l.valor_pago === null ? null : Number(l.valor_pago),
    dataVencimento: l.data_vencimento,
    dataPagamento: l.data_pagamento,
    numeroParcela: l.numero_parcela,
    totalParcelas: l.compromisso_id ? (totais.get(l.compromisso_id) ?? null) : null,
    anoReferencia: l.ano_referencia,
    situacao: l.situacao as Situacao,
    codigoPagamento: decifrarOpcional(l.codigo_pagamento_enc, userId),
    comprovantes: comprovantes.get(l.id) ?? [],
    cartaoId: l.cartao_id,
    dataCompra: l.data_compra,
    ajusteFatura: l.ajuste_fatura ?? false,
  }));
}

export async function listarLancamentosDoMes(ano: number, mes: number): Promise<Lancamento[]> {
  const usuario = await getUsuario();
  const supabase = await createClient();
  const { inicio, fim } = intervaloDoMes(ano, mes);

  const { data, error } = await supabase
    .from("vw_lancamentos")
    .select(COLUNAS)
    .gte("data_vencimento", inicio)
    .lt("data_vencimento", fim)
    .neq("status", "cancelado")
    .order("data_vencimento");

  if (error) throw erroDoBanco(error);
  return paraLancamentos(supabase, data as LinhaLancamento[], usuario.id);
}

/**
 * Teto de linhas lidas por busca. Os textos são cifrados: a busca por texto decifra no servidor
 * o que os outros filtros (feitos no SQL) deixaram passar, então o período precisa ter um limite.
 */
export const LIMITE_HISTORICO = 1000;

/** Histórico com filtros, do vencimento mais recente para o mais antigo. */
export async function buscarLancamentos(f: FiltrosHistorico): Promise<{ lancamentos: Lancamento[]; limiteAtingido: boolean }> {
  const usuario = await getUsuario();
  const supabase = await createClient();

  let consulta = supabase
    .from("vw_lancamentos")
    .select(COLUNAS)
    .gte("data_vencimento", f.de)
    .lte("data_vencimento", f.ate)
    .neq("status", "cancelado");
  if (f.categoria === "sem") consulta = consulta.is("categoria_id", null);
  else if (f.categoria) consulta = consulta.eq("categoria_id", f.categoria);
  if (f.situacao === "aberto") consulta = consulta.in("situacao", ["pendente", "atrasado"]);
  else if (f.situacao) consulta = consulta.eq("situacao", f.situacao === "pago" ? "pago" : "atrasado");

  const { data, error } = await consulta
    .order("data_vencimento", { ascending: false })
    .order("id")
    .limit(LIMITE_HISTORICO);
  if (error) throw erroDoBanco(error);

  const linhas = data as LinhaLancamento[];
  const todos = await paraLancamentos(supabase, linhas, usuario.id);
  return {
    lancamentos: f.texto ? todos.filter((l) => combinaComTexto(l, f.texto)) : todos,
    limiteAtingido: linhas.length === LIMITE_HISTORICO,
  };
}

export async function resumoDoMes(ano: number, mes: number): Promise<ResumoMensal> {
  await getUsuario();
  const supabase = await createClient();
  const { inicio } = intervaloDoMes(ano, mes);

  const { data, error } = await supabase
    .from("vw_resumo_mensal")
    .select("total_previsto, total_pago, total_pendente, total_atrasado")
    .eq("mes", inicio)
    .maybeSingle();

  if (error) throw erroDoBanco(error);

  return {
    totalPrevisto: Number(data?.total_previsto ?? 0),
    totalPago: Number(data?.total_pago ?? 0),
    totalPendente: Number(data?.total_pendente ?? 0),
    totalAtrasado: Number(data?.total_atrasado ?? 0),
  };
}

/**
 * O que sai em cada mês do período (contas pagas pelo valor real, a pagar pelo previsto):
 * "AAAA-MM" → total. Gastos no cartão contam no mês em que a fatura vence.
 * `de` e `ate`: primeiro dia do mês ("AAAA-MM-01"), inclusive.
 */
export async function saidasPorMes(de: string, ate: string): Promise<Map<string, { total: number; aPagar: number }>> {
  await getUsuario();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vw_resumo_mensal")
    .select("mes, total_pago, total_pendente")
    .gte("mes", de)
    .lte("mes", ate);
  if (error) throw erroDoBanco(error);

  return new Map(
    data
      .filter((r): r is typeof r & { mes: string } => r.mes !== null)
      .map((r) => {
        const pago = Number(r.total_pago ?? 0);
        const aPagar = Number(r.total_pendente ?? 0);
        return [r.mes.slice(0, 7), { total: Math.round((pago + aPagar) * 100) / 100, aPagar }];
      }),
  );
}
