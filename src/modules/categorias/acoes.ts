"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { getUsuario } from "@/shared/sessao";
import { cifrar } from "@/shared/crypto";
import { createClient } from "@/shared/db/server";
import { listarCategorias, type Categoria } from "./dados";
import { normalizarTexto } from "@/shared/texto";
import { categoriaSchema, edicaoCategoriaSchema } from "./validacoes";

export type EstadoCategoria = {
  mensagem?: string;
  erros?: Record<string, string[] | undefined>;
  valores?: Record<string, string>;
};

/** Teto por conta: os nomes são cifrados, então cada lista decifra todas. */
const MAX_CATEGORIAS = 100;

function valoresDo(formData: FormData) {
  return Object.fromEntries(
    [...formData.entries()].filter(([, v]) => typeof v === "string") as [string, string][],
  );
}

/** Os nomes são cifrados: a checagem de nome repetido acontece aqui, não num unique do banco. */
function erroDeNome(todas: Categoria[], nome: string, ignorarId?: string): string | null {
  const igual = todas.find((c) => c.id !== ignorarId && normalizarTexto(c.nome) === normalizarTexto(nome));
  if (!igual) return null;
  return igual.arquivada
    ? `Já existe uma categoria arquivada com esse nome. Reative "${igual.nome}" em vez de criar outra.`
    : `Já existe a categoria "${igual.nome}".`;
}

export async function criarCategoria(_prev: EstadoCategoria, formData: FormData): Promise<EstadoCategoria> {
  const usuario = await getUsuario();
  const valores = valoresDo(formData);
  const parsed = categoriaSchema.safeParse(valores);
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors, valores };
  const d = parsed.data;

  const todas = await listarCategorias({ incluirArquivadas: true });
  const erroNome = erroDeNome(todas, d.nome);
  if (erroNome) return { erros: { nome: [erroNome] }, valores };
  if (todas.length >= MAX_CATEGORIAS) return { mensagem: `Você chegou ao limite de ${MAX_CATEGORIAS} categorias.`, valores };

  const supabase = await createClient();
  const { error } = await supabase
    .from("categorias")
    .insert({ user_id: usuario.id, nome_enc: cifrar(d.nome, usuario.id), cor: d.cor });
  if (error) return { mensagem: "Não foi possível criar a categoria.", valores };

  redirect("/categorias");
}

export async function editarCategoria(_prev: EstadoCategoria, formData: FormData): Promise<EstadoCategoria> {
  const usuario = await getUsuario();
  const valores = valoresDo(formData);
  const parsed = edicaoCategoriaSchema.safeParse(valores);
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors, valores };
  const d = parsed.data;

  const erroNome = erroDeNome(await listarCategorias({ incluirArquivadas: true }), d.nome, d.id);
  if (erroNome) return { erros: { nome: [erroNome] }, valores };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categorias")
    .update({ nome_enc: cifrar(d.nome, usuario.id), cor: d.cor })
    .eq("id", d.id)
    .select("id");
  if (error || data.length === 0) return { mensagem: "Não foi possível salvar as alterações.", valores };

  redirect("/categorias");
}

async function definirArquivada(formData: FormData, arquivada: boolean) {
  await getUsuario();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createClient();
  const { data, error } = await supabase.from("categorias").update({ arquivada }).eq("id", id).select("id");
  if (error || data.length === 0) {
    throw new Error(arquivada ? "Não foi possível arquivar a categoria." : "Não foi possível reativar a categoria.");
  }
  redirect("/categorias");
}

/** Some das opções dos formulários; as contas que já a usam continuam com ela. */
export async function arquivarCategoria(formData: FormData) {
  await definirArquivada(formData, true);
}

export async function reativarCategoria(formData: FormData) {
  await definirArquivada(formData, false);
}

/**
 * Só categorias criadas pela pessoa. As do catálogo seriam recriadas no próximo login (garantirCategoriasPadrao).
 * As contas que a usavam ficam sem categoria (on delete set null).
 */
export async function excluirCategoria(formData: FormData) {
  await getUsuario();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createClient();
  const { data, error } = await supabase.from("categorias").delete().eq("id", id).is("chave", null).select("id");
  if (error || data.length === 0) throw new Error("Não foi possível excluir a categoria.");
  redirect("/categorias");
}
