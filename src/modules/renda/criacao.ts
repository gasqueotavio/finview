import "server-only";
import { cifrar } from "@/shared/crypto";
import type { createClient } from "@/shared/db/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type NovaRendaMensal = {
  descricao: string;
  valor: number;
  valorVariavel: boolean;
  /** Data do primeiro recebimento ("AAAA-MM-DD"): dela saem o mês de início e o dia. */
  data: string;
};

/**
 * Cria uma renda que se repete todo mês e gera os recebimentos (12 meses à frente).
 * Se a geração falhar, desfaz a renda: sem recebimentos ela não aparece em lugar nenhum.
 * Devolve o id, ou null se não deu para salvar.
 */
export async function inserirRendaMensal(supabase: Supabase, userId: string, r: NovaRendaMensal): Promise<string | null> {
  const { data: renda, error } = await supabase
    .from("rendas")
    .insert({
      user_id: userId,
      descricao_enc: cifrar(r.descricao, userId),
      valor: r.valor,
      valor_variavel: r.valorVariavel,
      dia_recebimento: Number(r.data.slice(8, 10)),
      inicio: `${r.data.slice(0, 7)}-01`,
    })
    .select("id")
    .single();
  if (error) return null;

  const { error: erroGeracao } = await supabase.rpc("gerar_recebimentos", { p_renda_id: renda.id });
  if (erroGeracao) {
    await supabase.from("rendas").delete().eq("id", renda.id);
    return null;
  }
  return renda.id;
}

/**
 * Configuração inicial: o que já devia ter entrado antes de hoje conta como recebido
 * (no dia e no valor previstos), para o mês não começar com entradas "atrasadas".
 */
export async function marcarRecebidosAte(supabase: Supabase, rendaId: string, hoje: string) {
  const { data, error } = await supabase
    .from("recebimentos")
    .select("id, valor, data_prevista")
    .eq("renda_id", rendaId)
    .lt("data_prevista", hoje)
    .is("data_recebimento", null);
  if (error) return false;
  for (const r of data) {
    const { error: erro } = await supabase
      .from("recebimentos")
      .update({ data_recebimento: r.data_prevista, valor_recebido: r.valor })
      .eq("id", r.id);
    if (erro) return false;
  }
  return true;
}
