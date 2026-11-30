"use server";

import { z } from "zod";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getUsuario } from "@/shared/sessao";
import { cifrar } from "@/shared/crypto";
import { createClient } from "@/shared/db/server";
import { normalizarTexto } from "@/shared/texto";
import { listarCartoes } from "./dados";
import { cartaoSchema, edicaoCartaoSchema, faturaSchema, pagamentoFaturaSchema } from "./validacoes";

export type EstadoCartao = {
  mensagem?: string;
  erros?: Record<string, string[] | undefined>;
  valores?: Record<string, string>;
  ok?: boolean;
};

const MAX_CARTOES = 30;

function valoresDo(formData: FormData) {
  return Object.fromEntries(
    [...formData.entries()].filter(([, v]) => typeof v === "string") as [string, string][],
  );
}

/** O apelido é cifrado: a checagem de nome repetido acontece aqui, não num unique do banco. */
async function erroDeNome(nome: string, ignorarId?: string) {
  const todos = await listarCartoes({ incluirArquivados: true });
  const igual = todos.find((c) => c.id !== ignorarId && normalizarTexto(c.nome) === normalizarTexto(nome));
  if (igual) return { erro: `Já existe o cartão "${igual.nome}"${igual.arquivado ? " (arquivado)" : ""}.`, total: todos.length };
  return { erro: null, total: todos.length };
}

export async function criarCartao(_prev: EstadoCartao, formData: FormData): Promise<EstadoCartao> {
  const usuario = await getUsuario();
  const valores = valoresDo(formData);
  const parsed = cartaoSchema.safeParse(valores);
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors, valores };
  const d = parsed.data;

  const { erro, total } = await erroDeNome(d.nome);
  if (erro) return { erros: { nome: [erro] }, valores };
  if (total >= MAX_CARTOES) return { mensagem: `Você chegou ao limite de ${MAX_CARTOES} cartões.`, valores };

  const supabase = await createClient();
  const { error } = await supabase.from("cartoes").insert({
    user_id: usuario.id,
    nome_enc: cifrar(d.nome, usuario.id),
    dia_fechamento: d.diaFechamento,
    dia_vencimento: d.diaVencimento,
    cor: d.cor,
  });
  if (error) return { mensagem: "Não foi possível salvar o cartão.", valores };

  redirect("/cartoes");
}

/** Mudar os dias vale para as próximas compras; o que já foi lançado fica na fatura em que estava. */
export async function editarCartao(_prev: EstadoCartao, formData: FormData): Promise<EstadoCartao> {
  const usuario = await getUsuario();
  const valores = valoresDo(formData);
  const parsed = edicaoCartaoSchema.safeParse(valores);
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors, valores };
  const d = parsed.data;

  const { erro } = await erroDeNome(d.nome, d.id);
  if (erro) return { erros: { nome: [erro] }, valores };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cartoes")
    .update({ nome_enc: cifrar(d.nome, usuario.id), dia_fechamento: d.diaFechamento, dia_vencimento: d.diaVencimento, cor: d.cor })
    .eq("id", d.id)
    .select("id");
  if (error || data.length === 0) return { mensagem: "Não foi possível salvar as alterações.", valores };

  redirect("/cartoes");
}

async function definirArquivado(formData: FormData, arquivado: boolean) {
  await getUsuario();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createClient();
  const { data, error } = await supabase.from("cartoes").update({ arquivado }).eq("id", id).select("id");
  if (error || data.length === 0) {
    throw new Error(arquivado ? "Não foi possível arquivar o cartão." : "Não foi possível reativar o cartão.");
  }
  redirect("/cartoes");
}

/** Sai das opções dos formulários; as faturas antigas continuam com ele. */
export async function arquivarCartao(formData: FormData) {
  await definirArquivado(formData, true);
}

export async function reativarCartao(formData: FormData) {
  await definirArquivado(formData, false);
}

/** Só cartão sem nenhum lançamento nem compromisso (o banco barra os outros). */
export async function excluirCartao(formData: FormData) {
  await getUsuario();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createClient();
  const { data, error } = await supabase.from("cartoes").delete().eq("id", id).select("id");
  if (error || data.length === 0) throw new Error("Não foi possível excluir o cartão. Se ele tem gastos, arquive.");
  redirect("/cartoes");
}

const DESCRICAO_AJUSTE = "Ajuste da fatura (juros, anuidade e outros)";

/** Paga a fatura inteira. Valor maior que a soma dos itens: a diferença entra como ajuste. */
export async function pagarFatura(_prev: EstadoCartao, formData: FormData): Promise<EstadoCartao> {
  const usuario = await getUsuario();
  const valores = valoresDo(formData);
  const parsed = pagamentoFaturaSchema.safeParse(valores);
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors, valores };
  const d = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.rpc("pagar_fatura", {
    p_cartao_id: d.cartaoId,
    p_vencimento: d.vencimento,
    p_data: d.data,
    ...(d.valorPago !== undefined && {
      p_valor_pago: d.valorPago,
      p_descricao_ajuste_enc: cifrar(DESCRICAO_AJUSTE, usuario.id),
    }),
  });
  if (error) {
    if (error.message.includes("menor que a soma")) {
      return {
        erros: { valorPago: ["É menor que a soma dos itens. Confira se algum gasto é da próxima fatura ou foi estornado."] },
        valores,
      };
    }
    if (error.message.includes("Nada a pagar")) return { mensagem: "Esta fatura já está paga.", valores };
    return { mensagem: "Não foi possível pagar a fatura.", valores };
  }

  refresh();
  return { ok: true };
}

export async function desfazerPagamentoFatura(cartaoId: string, vencimento: string): Promise<EstadoCartao> {
  await getUsuario();
  const parsed = faturaSchema.safeParse({ cartaoId, vencimento });
  if (!parsed.success) return { mensagem: "Fatura inválida." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("desfazer_fatura", { p_cartao_id: parsed.data.cartaoId, p_vencimento: parsed.data.vencimento });
  if (error) return { mensagem: "Não foi possível desfazer o pagamento." };

  refresh();
  return { ok: true };
}
