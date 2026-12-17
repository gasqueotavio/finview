import "server-only";
import { cifrar, cifrarOpcional } from "@/shared/crypto";
import type { createClient } from "@/shared/db/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Os tipos que a configuração inicial cadastra (sem juros nem cartão: isso fica para depois, na tela de compromissos). */
export type TipoCompromissoSimples = "fixo" | "assinatura" | "parcelamento";

export type NovoCompromissoMensal = {
  descricao: string;
  valor: number;
  valorVariavel: boolean;
  tipo: TipoCompromissoSimples;
  categoriaId: string | null;
  /** Chave do catálogo (ex.: "aluguel"), para o catálogo mostrar como já cadastrado. */
  modelo?: string;
  /** Primeiro vencimento gerado ("AAAA-MM-DD"). */
  primeiroVencimento: string;
  /** Parcelamento: número da parcela que vence em primeiroVencimento e o total. */
  parcelaAtual?: number;
  totalParcelas?: number;
};

/**
 * Cria um compromisso mensal simples e gera os lançamentos. Se a geração falhar, desfaz.
 * Devolve o id, ou null se não deu para salvar.
 */
export async function inserirCompromissoMensal(supabase: Supabase, userId: string, c: NovoCompromissoMensal): Promise<string | null> {
  const parcelado = c.tipo === "parcelamento";
  const { data, error } = await supabase
    .from("compromissos")
    .insert({
      user_id: userId,
      categoria_id: c.categoriaId,
      tipo: c.tipo,
      frequencia: "mensal",
      descricao_enc: cifrar(c.descricao, userId),
      modelo_enc: cifrarOpcional(c.modelo, userId),
      valor_parcela: c.valor,
      valor_variavel: c.valorVariavel,
      total_parcelas: parcelado ? (c.totalParcelas ?? null) : null,
      primeira_parcela: parcelado ? (c.parcelaAtual ?? 1) : 1,
      data_vencimento_inicial: c.primeiroVencimento,
    })
    .select("id")
    .single();
  if (error) return null;

  const { error: erroGeracao } = await supabase.rpc("gerar_lancamentos", { p_compromisso_id: data.id });
  if (erroGeracao) {
    await supabase.from("compromissos").delete().eq("id", data.id);
    return null;
  }
  return data.id;
}

/**
 * Configuração inicial: o que venceu antes de hoje conta como pago (no dia e no valor
 * previstos), para o mês não começar com contas "atrasadas" que a pessoa já pagou.
 */
export async function marcarPagosAte(supabase: Supabase, compromissoId: string, hoje: string) {
  const { data, error } = await supabase
    .from("lancamentos")
    .select("id, valor, data_vencimento")
    .eq("compromisso_id", compromissoId)
    .eq("status", "pendente")
    .lt("data_vencimento", hoje);
  if (error) return false;
  for (const l of data) {
    const { error: erro } = await supabase
      .from("lancamentos")
      .update({ status: "pago", data_pagamento: l.data_vencimento, valor_pago: l.valor })
      .eq("id", l.id);
    if (erro) return false;
  }
  return true;
}
