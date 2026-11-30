import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getUsuario } from "@/shared/sessao";
import { CATEGORIAS_PADRAO } from "./padrao";
import { cifrar, decifrar } from "@/shared/crypto";
import { createClient } from "@/shared/db/server";
import { erroDoBanco } from "@/shared/db/erro";

export type Categoria = {
  id: string;
  /** Preenchida só nas categorias do catálogo padrão (que não podem ser excluídas, só arquivadas). */
  chave: string | null;
  nome: string;
  cor: string;
  arquivada: boolean;
};

export type CategoriaComUso = Categoria & { lancamentos: number; compromissos: number };

// Cria as categorias do catálogo que o usuário ainda não tem. Idempotente.
// Os nomes precisam ser cifrados com a chave do usuário, por isso não dá para fazer via trigger no banco.
// Roda a cada login com Google: por isso uma categoria padrão excluída voltaria, e elas só podem ser arquivadas.
export async function garantirCategoriasPadrao(supabase: SupabaseClient, userId: string) {
  const { data: existentes, error } = await supabase.from("categorias").select("chave").not("chave", "is", null);
  if (error) throw erroDoBanco(error);

  const jaTem = new Set(existentes.map((c) => c.chave));
  const faltando = CATEGORIAS_PADRAO.filter((c) => !jaTem.has(c.chave)).map((c) => ({
    user_id: userId,
    chave: c.chave,
    nome_enc: cifrar(c.nome, userId),
    cor: c.cor,
  }));
  if (faltando.length === 0) return;

  const { error: erroInsert } = await supabase
    .from("categorias")
    .upsert(faltando, { onConflict: "user_id,chave", ignoreDuplicates: true });
  if (erroInsert) throw erroDoBanco(erroInsert);
}

/**
 * Por padrão, só as ativas (as que aparecem para escolher nos formulários).
 * Com `incluirArquivadas`, também as arquivadas: para mostrar nome e cor de contas antigas que ainda as usam.
 */
export async function listarCategorias({ incluirArquivadas = false } = {}): Promise<Categoria[]> {
  const usuario = await getUsuario();
  const supabase = await createClient();

  let consulta = supabase.from("categorias").select("id, chave, nome_enc, cor, arquivada");
  if (!incluirArquivadas) consulta = consulta.eq("arquivada", false);
  const { data, error } = await consulta;
  if (error) throw erroDoBanco(error);

  return data
    .map((c) => ({ id: c.id, chave: c.chave, nome: decifrar(c.nome_enc, usuario.id), cor: c.cor, arquivada: c.arquivada }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Uma categoria e quantas contas a usam (para avisar antes de excluir). */
export async function obterCategoria(id: string): Promise<CategoriaComUso | null> {
  const usuario = await getUsuario();
  const supabase = await createClient();

  const [categoria, lancamentos, compromissos] = await Promise.all([
    supabase.from("categorias").select("id, chave, nome_enc, cor, arquivada").eq("id", id).maybeSingle(),
    supabase.from("lancamentos").select("id", { count: "exact", head: true }).eq("categoria_id", id),
    supabase.from("compromissos").select("id", { count: "exact", head: true }).eq("categoria_id", id),
  ]);
  if (categoria.error) throw erroDoBanco(categoria.error);
  if (lancamentos.error) throw erroDoBanco(lancamentos.error);
  if (compromissos.error) throw erroDoBanco(compromissos.error);
  if (!categoria.data) return null;

  const c = categoria.data;
  return {
    id: c.id,
    chave: c.chave,
    nome: decifrar(c.nome_enc, usuario.id),
    cor: c.cor,
    arquivada: c.arquivada,
    lancamentos: lancamentos.count ?? 0,
    compromissos: compromissos.count ?? 0,
  };
}
