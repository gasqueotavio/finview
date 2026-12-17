"use server";

import { z } from "zod";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { getUsuario } from "@/shared/sessao";
import { cifrar, cifrarOpcional } from "@/shared/crypto";
import { hojeEmBrasilia } from "@/shared/formato";
import { createClient } from "@/shared/db/server";
import { apagarArquivosPendentes, problemaDoArquivo, salvarComprovante } from "./comprovantes";
import { camposDaEdicao } from "./edicao";
import { diasDoCartao } from "@/modules/cartoes/server";
import { vencimentoDaCompra } from "@/modules/cartoes";
import { avulsoSchema, codigoPagamentoSchema, edicaoAvulsoSchema, pagamentoSchema, valorRealSchema } from "./validacoes";

export type EstadoAcao = {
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

export async function pagarLancamento(_prev: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  await getUsuario();
  // Devolvidos em todo erro: o formulário volta com o que a pessoa digitou, não com o previsto.
  const valores = valoresDo(formData);
  const parsed = pagamentoSchema.safeParse(valores);
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors, valores };

  const supabase = await createClient();
  const { error } = await supabase.rpc("pagar_lancamento", {
    p_lancamento_id: parsed.data.id,
    p_valor_pago: parsed.data.valorPago,
    p_data: parsed.data.dataPagamento,
  });
  if (error) return { mensagem: "Não foi possível registrar o pagamento.", valores };

  refresh();
  return { ok: true };
}

export async function informarValorReal(_prev: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  await getUsuario();
  const valores = valoresDo(formData);
  const parsed = valorRealSchema.safeParse(valores);
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors, valores };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lancamentos")
    .update({ valor: parsed.data.valor })
    .eq("id", parsed.data.id)
    .eq("status", "pendente")
    .select("id");
  if (error || data.length === 0) return { mensagem: "Não foi possível atualizar o valor.", valores };

  refresh();
  return { ok: true };
}

export async function desfazerPagamento(id: string): Promise<EstadoAcao> {
  await getUsuario();
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { mensagem: "Lançamento inválido." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("desfazer_pagamento", { p_lancamento_id: parsed.data });
  if (error) return { mensagem: "Não foi possível desfazer o pagamento." };

  refresh();
  return { ok: true };
}

/** Pagamento em um toque: valor previsto, data de hoje. Só para valores que não são estimativa. */
export async function pagarAgora(id: string): Promise<EstadoAcao> {
  await getUsuario();
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { mensagem: "Lançamento inválido." };

  const supabase = await createClient();
  const { data: lancamento, error: erroBusca } = await supabase
    .from("lancamentos")
    .select("valor, valor_estimado")
    .eq("id", parsed.data)
    .eq("status", "pendente")
    .single();
  if (erroBusca) return { mensagem: "Lançamento não encontrado ou já pago." };
  if (lancamento.valor_estimado) return { mensagem: "Informe o valor real antes de pagar." };

  const { error } = await supabase.rpc("pagar_lancamento", {
    p_lancamento_id: parsed.data,
    p_valor_pago: lancamento.valor,
    p_data: hojeEmBrasilia(),
  });
  if (error) return { mensagem: "Não foi possível registrar o pagamento." };

  refresh();
  return { ok: true };
}

/** Arquivo opcional de um formulário: o navegador manda um File vazio quando nada foi escolhido. */
function arquivoDo(formData: FormData, campo = "arquivo") {
  const arquivo = formData.get(campo);
  return arquivo instanceof File && arquivo.size > 0 ? arquivo : null;
}

export async function criarLancamentoAvulso(_prev: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await getUsuario();
  const valores = valoresDo(formData);
  const parsed = avulsoSchema.safeParse(valores);
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors, valores };
  const d = parsed.data;
  const arquivo = arquivoDo(formData);
  // Confere o arquivo ANTES de criar o gasto: se for recusado depois, o gasto criado teria de ser
  // desfeito, e uma falha nesse desfazer deixaria um gasto sem o anexo (e um duplicado ao repetir).
  if (arquivo) {
    const problema = await problemaDoArquivo(arquivo);
    if (problema) return { erros: { arquivo: [problema] }, valores };
  }

  // No cartão: a data informada é a da compra, e o gasto vence com a fatura em que ela cai.
  let vencimento = d.dataVencimento;
  if (d.cartaoId) {
    const dias = await diasDoCartao(d.cartaoId);
    if (!dias) return { erros: { cartaoId: ["Cartão não encontrado."] }, valores };
    vencimento = vencimentoDaCompra(d.dataVencimento, dias);
  }

  const supabase = await createClient();
  const { data: criado, error } = await supabase.from("lancamentos").insert({
    user_id: usuario.id,
    tipo: "avulso",
    categoria_id: d.categoriaId ?? null,
    descricao_enc: cifrar(d.descricao, usuario.id),
    observacao_enc: cifrarOpcional(d.observacao, usuario.id),
    codigo_pagamento_enc: cifrarOpcional(d.codigo, usuario.id),
    valor: d.valor,
    data_vencimento: vencimento,
    ...(d.cartaoId && { cartao_id: d.cartaoId, data_compra: d.dataVencimento }),
    ...(d.dataPagamento && { status: "pago", data_pagamento: d.dataPagamento, valor_pago: d.valor }),
  }).select("id").single();
  if (error) return { mensagem: "Não foi possível salvar o gasto.", valores };

  if (arquivo) {
    const anexo = await salvarComprovante(supabase, usuario.id, criado.id, arquivo);
    if (!anexo.ok) {
      // Sem o arquivo, desfaz o gasto: a pessoa corrige e salva de novo, sem ficar duplicado.
      await supabase.from("lancamentos").delete().eq("id", criado.id);
      return { erros: { arquivo: [anexo.mensagem] }, valores };
    }
  }

  redirect(`/dashboard?mes=${vencimento.slice(0, 7)}`);
}

/** Edita um gasto avulso. Se já estava pago, o pagamento acompanha o novo valor e a nova data. */
export async function editarLancamentoAvulso(_prev: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await getUsuario();
  const valores = valoresDo(formData);
  const parsed = edicaoAvulsoSchema.safeParse(valores);
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors, valores };
  const d = parsed.data;

  const supabase = await createClient();
  const { data: atual, error: erroBusca } = await supabase
    .from("lancamentos")
    .select("status, cartao_id, ajuste_fatura, valor, valor_pago, data_vencimento, data_pagamento")
    .eq("id", d.id)
    .eq("tipo", "avulso")
    .single();
  if (erroBusca || atual.ajuste_fatura) return { mensagem: "Gasto não encontrado.", valores };

  // No cartão, a data é a da compra: recalcula a fatura. Fatura paga não muda por aqui.
  let noCartao: { cartao_id: string; data_compra: string; data_vencimento: string } | null = null;
  if (atual.cartao_id) {
    if (atual.status === "pago") {
      return { mensagem: "A fatura deste gasto já foi paga. Desfaça o pagamento da fatura para editar.", valores };
    }
    const dias = await diasDoCartao(atual.cartao_id, { incluirArquivado: true });
    if (!dias) return { mensagem: "Cartão não encontrado.", valores };
    noCartao = { cartao_id: atual.cartao_id, data_compra: d.data, data_vencimento: vencimentoDaCompra(d.data, dias) };
  }

  const { data, error } = await supabase
    .from("lancamentos")
    .update({
      descricao_enc: cifrar(d.descricao, usuario.id),
      observacao_enc: cifrarOpcional(d.observacao, usuario.id),
      categoria_id: d.categoriaId ?? null,
      ...camposDaEdicao(
        {
          status: atual.status,
          valor: Number(atual.valor),
          valorPago: atual.valor_pago === null ? null : Number(atual.valor_pago),
          dataVencimento: atual.data_vencimento,
          dataPagamento: atual.data_pagamento,
        },
        { valor: d.valor, data: d.data },
      ),
      ...noCartao,
    })
    .eq("id", d.id)
    .eq("tipo", "avulso")
    .select("id");
  // Sem linha alterada (ex.: excluído noutra aba): não dizer que salvou.
  if (error || data.length === 0) return { mensagem: "Não foi possível salvar as alterações.", valores };

  refresh();
  return { ok: true };
}

/** Exclui um gasto avulso. Parcelas de compromisso não são excluídas uma a uma (use editar/cancelar o compromisso). */
export async function excluirLancamentoAvulso(id: string): Promise<EstadoAcao> {
  await getUsuario();
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { mensagem: "Gasto inválido." };

  const supabase = await createClient();
  // Gasto de fatura já paga e ajuste da fatura não saem por aqui: o dinheiro já saiu da conta
  // (desfaça o pagamento da fatura antes).
  const { data, error } = await supabase
    .from("lancamentos")
    .delete()
    .eq("id", parsed.data)
    .eq("tipo", "avulso")
    .eq("ajuste_fatura", false)
    .or("cartao_id.is.null,status.neq.pago")
    .select("id");
  if (error || data.length === 0) return { mensagem: "Não foi possível excluir o gasto." };

  after(apagarArquivosPendentes);
  refresh();
  return { ok: true };
}

/** Linha digitável ou Pix de qualquer lançamento (inclusive parcelas de compromisso). Vazio remove. */
export async function definirCodigoPagamento(_prev: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const usuario = await getUsuario();
  const valores = valoresDo(formData);
  const parsed = codigoPagamentoSchema.safeParse(valores);
  if (!parsed.success) return { erros: z.flattenError(parsed.error).fieldErrors, valores };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lancamentos")
    .update({ codigo_pagamento_enc: cifrarOpcional(parsed.data.codigo, usuario.id) })
    .eq("id", parsed.data.id)
    .select("id");
  if (error || data.length === 0) return { mensagem: "Não foi possível salvar o código.", valores };

  refresh();
  return { ok: true };
}

export async function anexarComprovante(formData: FormData): Promise<EstadoAcao> {
  const usuario = await getUsuario();
  const id = z.uuid().safeParse(formData.get("lancamentoId"));
  const arquivo = arquivoDo(formData);
  if (!id.success) return { mensagem: "Lançamento inválido." };
  if (!arquivo) return { mensagem: "Escolha um arquivo." };

  const supabase = await createClient();
  const r = await salvarComprovante(supabase, usuario.id, id.data, arquivo);
  if (!r.ok) return { mensagem: r.mensagem };

  refresh();
  return { ok: true };
}

export async function removerComprovante(id: string): Promise<EstadoAcao> {
  await getUsuario();
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return { mensagem: "Arquivo inválido." };

  const supabase = await createClient();
  const { data, error } = await supabase.from("comprovantes").delete().eq("id", parsed.data).select("id");
  if (error || data.length === 0) return { mensagem: "Não foi possível remover o arquivo." };

  // O trigger pôs o arquivo na fila; o Storage é limpo depois da resposta.
  after(apagarArquivosPendentes);
  refresh();
  return { ok: true };
}
