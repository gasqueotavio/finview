"use server";

import { z } from "zod";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getUsuario } from "@/shared/sessao";
import { cifrar } from "@/shared/crypto";
import { hojeEmBrasilia } from "@/shared/formato";
import { createClient } from "@/shared/db/server";
import { edicaoRecebimentoSchema, edicaoRendaSchema, recebimentoSchema, rendaSchema } from "./validacoes";

export type EstadoRenda = {
  mensagem?: string;
  erros?: Record<string, string[] | undefined>;
  valores?: Record<string, string>;
  ok?: boolean;
};

function valoresDo(formData: FormData) {
  return Object.fromEntries(
    [...formData.entries()].filter(([, v]) => typeof v === "string") as [string, string][],
  );
}

const competenciaDe = (data: string) => `${data.slice(0, 7)}-01`;

export async function criarRenda(_prev: EstadoRenda, formData: FormData): Promise<EstadoRenda> {
  const usuario = await getUsuario();
  const valores = valoresDo(formData);
  const parsed = rendaSchema.safeParse(valores);
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors, valores };
  const d = parsed.data;
  const descricaoEnc = cifrar(d.descricao, usuario.id);

  const supabase = await createClient();
  if (d.recorrente) {
    const { data: renda, error } = await supabase
      .from("rendas")
      .insert({
        user_id: usuario.id,
        descricao_enc: descricaoEnc,
        valor: d.valor,
        valor_variavel: d.valorVariavel,
        dia_recebimento: Number(d.data.slice(8, 10)),
        inicio: competenciaDe(d.data),
      })
      .select("id")
      .single();
    if (error) return { mensagem: "Não foi possível salvar a renda.", valores };

    const { error: erroGeracao } = await supabase.rpc("gerar_recebimentos", { p_renda_id: renda.id });
    if (erroGeracao) {
      // Sem os recebimentos a renda não aparece em lugar nenhum: desfaz em vez de deixar pela metade.
      await supabase.from("rendas").delete().eq("id", renda.id);
      return { mensagem: "Não foi possível salvar a renda.", valores };
    }
  } else {
    const { error } = await supabase.from("recebimentos").insert({
      user_id: usuario.id,
      descricao_enc: descricaoEnc,
      valor: d.valor,
      competencia: competenciaDe(d.data),
      data_prevista: d.data,
      ...(d.jaRecebido && { data_recebimento: d.data, valor_recebido: d.valor }),
    });
    if (error) return { mensagem: "Não foi possível salvar o recebimento.", valores };
  }

  redirect(`/dashboard?mes=${d.data.slice(0, 7)}`);
}

export async function editarRenda(_prev: EstadoRenda, formData: FormData): Promise<EstadoRenda> {
  const usuario = await getUsuario();
  const valores = valoresDo(formData);
  const parsed = edicaoRendaSchema.safeParse(valores);
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors, valores };
  const d = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.rpc("editar_renda", {
    p_renda_id: d.id,
    p_descricao_enc: cifrar(d.descricao, usuario.id),
    p_valor: d.valor,
    p_valor_variavel: d.valorVariavel,
    p_dia: d.dia,
  });
  if (error) return { mensagem: "Não foi possível salvar as alterações.", valores };

  redirect("/renda");
}

/** A renda acabou: some dos meses futuros, o que já foi recebido continua no histórico. */
export async function encerrarRenda(formData: FormData) {
  await getUsuario();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createClient();
  const { error } = await supabase.rpc("encerrar_renda", { p_renda_id: id, p_data: hojeEmBrasilia() });
  if (error) throw new Error("Não foi possível encerrar a renda.");
  redirect("/renda");
}

/** Exclui a renda e todos os recebimentos dela, inclusive o histórico (para manter o histórico, use Encerrar). */
export async function excluirRenda(formData: FormData) {
  await getUsuario();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createClient();
  const { data, error } = await supabase.from("rendas").delete().eq("id", id).select("id");
  if (error || data.length === 0) throw new Error("Não foi possível excluir a renda.");
  redirect("/renda");
}

/** Recebimento em um toque: valor previsto, data de hoje. Só para valores que não são estimativa. */
export async function receberAgora(id: string): Promise<EstadoRenda> {
  await getUsuario();
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { mensagem: "Recebimento inválido." };

  const supabase = await createClient();
  const { data: atual, error: erroBusca } = await supabase
    .from("recebimentos")
    .select("valor, valor_estimado")
    .eq("id", parsed.data)
    .is("data_recebimento", null)
    .single();
  if (erroBusca) return { mensagem: "Recebimento não encontrado ou já recebido." };
  if (atual.valor_estimado) return { mensagem: "Informe quanto entrou antes de confirmar." };

  const { error } = await supabase
    .from("recebimentos")
    .update({ data_recebimento: hojeEmBrasilia(), valor_recebido: atual.valor })
    .eq("id", parsed.data)
    .is("data_recebimento", null);
  if (error) return { mensagem: "Não foi possível confirmar o recebimento." };

  refresh();
  return { ok: true };
}

/** Confirma com o valor e a data reais. Se o valor era estimativa, o previsto passa a ser o real. */
export async function confirmarRecebimento(_prev: EstadoRenda, formData: FormData): Promise<EstadoRenda> {
  await getUsuario();
  const valores = valoresDo(formData);
  const parsed = recebimentoSchema.safeParse(valores);
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors, valores };
  const d = parsed.data;

  const supabase = await createClient();
  const { data: atual, error: erroBusca } = await supabase
    .from("recebimentos")
    .select("valor_estimado")
    .eq("id", d.id)
    .is("data_recebimento", null)
    .single();
  if (erroBusca) return { mensagem: "Recebimento não encontrado ou já recebido.", valores };

  const { error } = await supabase
    .from("recebimentos")
    .update({
      data_recebimento: d.data,
      valor_recebido: d.valor,
      ...(atual.valor_estimado && { valor: d.valor, valor_estimado: false }),
    })
    .eq("id", d.id)
    .is("data_recebimento", null);
  if (error) return { mensagem: "Não foi possível confirmar o recebimento.", valores };

  refresh();
  return { ok: true };
}

const nomeDoMes = new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" });

/**
 * Corrige a previsão de um recebimento ainda não recebido, sem marcá-lo como recebido.
 * De uma renda: vale só para este mês e a data fica dentro dele (um recebimento por mês).
 * Avulso: pode mudar de mês e de descrição.
 */
export async function editarRecebimento(_prev: EstadoRenda, formData: FormData): Promise<EstadoRenda> {
  const usuario = await getUsuario();
  const valores = valoresDo(formData);
  const parsed = edicaoRecebimentoSchema.safeParse(valores);
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors, valores };
  const d = parsed.data;

  const supabase = await createClient();
  const { data: atual, error: erroBusca } = await supabase
    .from("recebimentos")
    .select("renda_id, competencia")
    .eq("id", d.id)
    .is("data_recebimento", null)
    .single();
  if (erroBusca) return { mensagem: "Recebimento não encontrado ou já recebido.", valores };

  const avulso = atual.renda_id === null;
  if (!avulso && competenciaDe(d.data) !== atual.competencia) {
    const mes = nomeDoMes.format(new Date(`${atual.competencia}T00:00:00Z`));
    return { erros: { data: [`Escolha um dia de ${mes}. Para mudar todos os meses, edite a renda.`] }, valores };
  }

  const { error } = await supabase
    .from("recebimentos")
    .update({
      valor: d.valor,
      data_prevista: d.data,
      ...(avulso && { competencia: competenciaDe(d.data) }),
      ...(avulso && d.descricao && { descricao_enc: cifrar(d.descricao, usuario.id) }),
    })
    .eq("id", d.id)
    .is("data_recebimento", null);
  if (error) return { mensagem: "Não foi possível salvar as alterações.", valores };

  refresh();
  return { ok: true };
}

export async function desfazerRecebimento(id: string): Promise<EstadoRenda> {
  await getUsuario();
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { mensagem: "Recebimento inválido." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recebimentos")
    .update({ data_recebimento: null, valor_recebido: null })
    .eq("id", parsed.data)
    .not("data_recebimento", "is", null)
    .select("id");
  if (error || data.length === 0) {
    console.error("desfazerRecebimento falhou", { id: parsed.data, erro: error ?? "nenhuma linha alterada" });
    return { mensagem: "Não foi possível desfazer." };
  }

  refresh();
  return { ok: true };
}

/** Só recebimentos avulsos; os de uma renda saem editando ou encerrando a renda. */
export async function excluirRecebimentoAvulso(id: string): Promise<EstadoRenda> {
  await getUsuario();
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { mensagem: "Recebimento inválido." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recebimentos")
    .delete()
    .eq("id", parsed.data)
    .is("renda_id", null)
    .select("id");
  if (error || data.length === 0) return { mensagem: "Não foi possível excluir." };

  refresh();
  return { ok: true };
}
