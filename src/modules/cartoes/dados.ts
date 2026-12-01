import "server-only";
import { getUsuario } from "@/shared/sessao";
import { decifrar } from "@/shared/crypto";
import { createClient } from "@/shared/db/server";
import { erroDoBanco } from "@/shared/db/erro";

export type Cartao = {
  id: string;
  /** Apelido ("Nubank", "Itaú da Ana"). Nunca o número do cartão. */
  nome: string;
  diaFechamento: number;
  diaVencimento: number;
  cor: string;
  arquivado: boolean;
};

export type CartaoComUso = Cartao & { lancamentos: number; compromissos: number };

type Linha = { id: string; nome_enc: string; dia_fechamento: number; dia_vencimento: number; cor: string; arquivado: boolean };

const COLUNAS = "id, nome_enc, dia_fechamento, dia_vencimento, cor, arquivado";

const paraCartao = (c: Linha, userId: string): Cartao => ({
  id: c.id,
  nome: decifrar(c.nome_enc, userId),
  diaFechamento: c.dia_fechamento,
  diaVencimento: c.dia_vencimento,
  cor: c.cor,
  arquivado: c.arquivado,
});

/**
 * Por padrão, só os ativos (os que aparecem para escolher nos formulários).
 * Com `incluirArquivados`, também os arquivados: para mostrar as faturas antigas.
 */
export async function listarCartoes({ incluirArquivados = false } = {}): Promise<Cartao[]> {
  const usuario = await getUsuario();
  const supabase = await createClient();

  let consulta = supabase.from("cartoes").select(COLUNAS);
  if (!incluirArquivados) consulta = consulta.eq("arquivado", false);
  const { data, error } = await consulta;
  if (error) throw erroDoBanco(error);

  return data.map((c) => paraCartao(c, usuario.id)).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Um cartão e quantas contas o usam (um cartão em uso não pode ser excluído, só arquivado). */
export async function obterCartao(id: string): Promise<CartaoComUso | null> {
  const usuario = await getUsuario();
  const supabase = await createClient();

  const [cartao, lancamentos, compromissos] = await Promise.all([
    supabase.from("cartoes").select(COLUNAS).eq("id", id).maybeSingle(),
    supabase.from("lancamentos").select("id", { count: "exact", head: true }).eq("cartao_id", id),
    supabase.from("compromissos").select("id", { count: "exact", head: true }).eq("cartao_id", id),
  ]);
  if (cartao.error) throw erroDoBanco(cartao.error);
  if (lancamentos.error) throw erroDoBanco(lancamentos.error);
  if (compromissos.error) throw erroDoBanco(compromissos.error);
  if (!cartao.data) return null;

  return { ...paraCartao(cartao.data, usuario.id), lancamentos: lancamentos.count ?? 0, compromissos: compromissos.count ?? 0 };
}

/**
 * Dias de fechamento e vencimento de um cartão do usuário (o RLS barra os de outras pessoas).
 * Arquivado só com `incluirArquivado` (editar um gasto antigo); um gasto novo não entra nele.
 */
export async function diasDoCartao(id: string, { incluirArquivado = false } = {}) {
  const supabase = await createClient();
  let consulta = supabase.from("cartoes").select("dia_fechamento, dia_vencimento").eq("id", id);
  if (!incluirArquivado) consulta = consulta.eq("arquivado", false);
  const { data, error } = await consulta.maybeSingle();
  if (error) throw erroDoBanco(error);
  return data ? { diaFechamento: data.dia_fechamento, diaVencimento: data.dia_vencimento } : null;
}
