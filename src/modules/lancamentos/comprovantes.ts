import "server-only";
import { randomUUID } from "node:crypto";
import { cifrar, cifrarBytes, decifrar, decifrarBytes } from "@/shared/crypto";
import { limparNomeArquivo, validarArquivo, type TipoAceito } from "@/shared/arquivo";
import { createAdminClient } from "@/shared/db/admin";
import type { createClient } from "@/shared/db/server";
import { erroDoBanco } from "@/shared/db/erro";

// Comprovantes (boleto, recibo, nota) anexados a um lançamento.
// O conteúdo vai cifrado para o Storage (bucket privado "comprovantes", pasta do usuário);
// a tabela comprovantes guarda o nome (cifrado), o tipo e o tamanho.

const BUCKET = "comprovantes";

/** 4 MB: o arquivo passa pelo servidor para ser cifrado, e a Vercel aceita até 4,5 MB por requisição. */
export const TAMANHO_MAXIMO_COMPROVANTE = 4 * 1024 * 1024;

export type Comprovante = { id: string; nome: string; tipo: TipoAceito; tamanho: number };

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Comprovantes de vários lançamentos de uma vez, por id do lançamento. */
export async function comprovantesPorLancamento(supabase: Supabase, ids: string[], userId: string) {
  const mapa = new Map<string, Comprovante[]>();
  if (ids.length === 0) return mapa;

  // Em lotes: os ids vão na URL (o histórico pode pedir 1000 de uma vez).
  const lotes: string[][] = [];
  for (let i = 0; i < ids.length; i += LOTE) lotes.push(ids.slice(i, i + LOTE));
  const respostas = await Promise.all(
    lotes.map((lote) =>
      supabase.from("comprovantes").select("id, lancamento_id, nome_enc, tipo, tamanho").in("lancamento_id", lote).order("criado_em"),
    ),
  );

  for (const { data, error } of respostas) {
    if (error) throw erroDoBanco(error);
    for (const c of data) {
      const lista = mapa.get(c.lancamento_id) ?? [];
      lista.push({ id: c.id, nome: decifrar(c.nome_enc, userId), tipo: c.tipo as TipoAceito, tamanho: c.tamanho });
      mapa.set(c.lancamento_id, lista);
    }
  }
  return mapa;
}

const LOTE = 150;

export type ResultadoAnexo = { ok: true } | { ok: false; mensagem: string };

/** Tamanho e tipo (pelos primeiros bytes) de um arquivo enviado; null se estiver tudo certo. */
export async function problemaDoArquivo(arquivo: File): Promise<string | null> {
  if (arquivo.size > TAMANHO_MAXIMO_COMPROVANTE) return "O arquivo passa de 4 MB. Envie uma foto ou um PDF menor.";
  const validado = validarArquivo(new Uint8Array(await arquivo.arrayBuffer()), TAMANHO_MAXIMO_COMPROVANTE);
  return validado.ok ? null : validado.mensagem;
}

/** Valida, cifra, envia ao Storage e registra. Se o registro falhar, o arquivo enviado é removido. */
export async function salvarComprovante(
  supabase: Supabase,
  userId: string,
  lancamentoId: string,
  arquivo: File,
): Promise<ResultadoAnexo> {
  // Confere o tamanho antes de carregar o conteúdo na memória.
  if (arquivo.size > TAMANHO_MAXIMO_COMPROVANTE) {
    return { ok: false, mensagem: "O arquivo passa de 4 MB. Envie uma foto ou um PDF menor." };
  }
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  const validado = validarArquivo(bytes, TAMANHO_MAXIMO_COMPROVANTE);
  if (!validado.ok) return validado;

  const caminho = `${userId}/${randomUUID()}`;
  const { error: erroEnvio } = await supabase.storage
    .from(BUCKET)
    .upload(caminho, cifrarBytes(bytes, userId), { contentType: "application/octet-stream", upsert: false });
  if (erroEnvio) return { ok: false, mensagem: "Não foi possível enviar o arquivo." };

  const { error } = await supabase.from("comprovantes").insert({
    user_id: userId,
    lancamento_id: lancamentoId,
    caminho,
    nome_enc: cifrar(limparNomeArquivo(arquivo.name, validado.tipo), userId),
    tipo: validado.tipo,
    tamanho: bytes.length,
  });
  if (error) {
    const { error: erroRemocao } = await supabase.storage.from(BUCKET).remove([caminho]);
    // Não deu para apagar agora: põe na fila, senão o arquivo cifrado fica no Storage sem registro.
    if (erroRemocao) await enfileirarParaApagar(caminho);
    const limite = error.message.match(/Limite de \d+ arquivos por (lançamento|conta)/)?.[0];
    return { ok: false, mensagem: limite ? `${limite}.` : "Não foi possível anexar o arquivo." };
  }
  return { ok: true };
}

async function enfileirarParaApagar(caminho: string) {
  try {
    await createAdminClient().from("arquivos_para_apagar").upsert({ caminho }, { onConflict: "caminho", ignoreDuplicates: true });
  } catch (erro) {
    console.error("enfileirarParaApagar falhou", { caminho, erro });
  }
}

/** Lê e decifra um comprovante do usuário logado (o RLS barra os de outras pessoas). */
export async function baixarComprovante(supabase: Supabase, id: string, userId: string) {
  const { data: registro, error } = await supabase
    .from("comprovantes")
    .select("caminho, nome_enc, tipo")
    .eq("id", id)
    .maybeSingle();
  if (error) throw erroDoBanco(error);
  if (!registro) return null;

  const { data: blob, error: erroDownload } = await supabase.storage.from(BUCKET).download(registro.caminho);
  if (erroDownload) throw erroDoBanco(erroDownload);

  return {
    nome: decifrar(registro.nome_enc, userId),
    tipo: registro.tipo as TipoAceito,
    conteudo: decifrarBytes(new Uint8Array(await blob.arrayBuffer()), userId),
  };
}

/**
 * Apaga do Storage os arquivos cujos registros saíram do banco (fila arquivos_para_apagar,
 * preenchida por trigger). Usa a chave de serviço; sem ela, os arquivos esperam o próximo cron.
 * Nunca lança: é limpeza, não pode derrubar a ação que a chamou.
 */
export async function apagarArquivosPendentes(limite = 500): Promise<{ apagados: number }> {
  let apagados = 0;
  try {
    const admin = createAdminClient();
    // Em lotes de 100: o delete da fila leva os caminhos na URL, e 500 de uma vez passavam do
    // tamanho aceito. O erro era ignorado e os mesmos itens voltavam para sempre, travando a fila.
    while (apagados < limite) {
      const { data, error } = await admin
        .from("arquivos_para_apagar")
        .select("caminho")
        .order("criado_em")
        .limit(Math.min(LOTE_FILA, limite - apagados));
      if (error) throw error;
      if (data.length === 0) break;

      const caminhos = data.map((a) => a.caminho);
      // remove() ignora caminhos que já não existem: a fila pode ser processada mais de uma vez.
      const { error: erroRemocao } = await admin.storage.from(BUCKET).remove(caminhos);
      if (erroRemocao) throw erroRemocao;
      const { error: erroFila } = await admin.from("arquivos_para_apagar").delete().in("caminho", caminhos);
      if (erroFila) throw erroFila;

      apagados += caminhos.length;
      if (data.length < LOTE_FILA) break;
    }
  } catch (erro) {
    // O que ficou na fila sai na próxima chamada (ou no cron diário).
    console.error("apagarArquivosPendentes falhou", erro);
  }
  return { apagados };
}

const LOTE_FILA = 100;
