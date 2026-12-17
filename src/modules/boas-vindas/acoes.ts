"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { getUsuario } from "@/shared/sessao";
import { hojeEmBrasilia } from "@/shared/formato";
import { createClient } from "@/shared/db/server";
import { garantirCategoriasPadrao, listarCategorias } from "@/modules/categorias/server";
import { buscarModelo } from "@/modules/compromissos";
import { inserirCompromissoMensal, marcarPagosAte } from "@/modules/compromissos/server";
import { inserirRendaMensal, marcarRecebidosAte } from "@/modules/renda/server";
import { CAMPO_ACEITE_CADASTRO, VERSAO_POLITICA, VERSAO_TERMOS, type AceiteCadastro } from "@/modules/conta";
import { gravarPerfil, registrarAceites } from "@/modules/conta/server";
import { registrarErro } from "@/modules/monitoramento/server";
import { diaNoMes } from "./datas";
import { cadastroAtual } from "./dados";
import { descricoesRepetidas } from "./duplicadas";
import { boasVindasSchema } from "./validacoes";

export type EstadoBoasVindas = { mensagem?: string; erros?: string[] };

const FALHA = "Não foi possível salvar a sua configuração. Nada foi gravado; tente de novo.";

function aceiteDoCadastro(valor: unknown): AceiteCadastro | null {
  const parsed = z
    .object({ termos: z.iso.date(), politica: z.iso.date(), em: z.iso.datetime({ offset: true }) })
    .safeParse(valor);
  return parsed.success ? parsed.data : null;
}

/**
 * Fim das boas-vindas: a pessoa confirmou o resumo. Grava tudo de uma vez (rendas,
 * compromissos, aceite dos Termos e a moeda) e leva ao início. Se algo falhar no meio,
 * desfaz o que já tinha sido criado, para não deixar a conta pela metade.
 */
export async function concluirBoasVindas(dados: unknown): Promise<EstadoBoasVindas> {
  const usuario = await getUsuario();
  const parsed = boasVindasSchema.safeParse(dados);
  if (!parsed.success) {
    return { mensagem: "Confira os dados antes de confirmar.", erros: parsed.error.issues.map((i) => i.message) };
  }
  const d = parsed.data;
  const supabase = await createClient();

  // Clique duplo ou outra aba: quem já concluiu só vai para o início.
  const { data: perfil } = await supabase.from("perfis").select("onboarding_concluido_em").maybeSingle();
  if (perfil?.onboarding_concluido_em) redirect("/dashboard");

  // Quem já usava o FinView também passa por aqui: o que já existe fica como está (as
  // boas-vindas só criam, nunca alteram nem apagam), e nada é cadastrado duas vezes.
  let atual;
  try {
    atual = await cadastroAtual();
  } catch {
    return { mensagem: "Não foi possível conferir o que você já tem cadastrado. Tente de novo." };
  }
  const repetidas = [
    ...descricoesRepetidas(
      d.rendas.map((r) => r.descricao),
      atual.rendas.map((r) => r.descricao),
    ),
    ...descricoesRepetidas(
      d.compromissos.map((c) => c.descricao),
      atual.compromissos.map((c) => c.descricao),
    ),
  ];
  if (repetidas.length > 0) {
    return {
      mensagem: `Já existe no FinView: ${repetidas.join(", ")}. Remova do resumo ou use outro nome; o que já está cadastrado continua igual.`,
    };
  }

  const hoje = hojeEmBrasilia();
  const rendasCriadas: string[] = [];
  const compromissosCriados: string[] = [];

  async function desfazer(motivo: string) {
    if (compromissosCriados.length) await supabase.from("compromissos").delete().in("id", compromissosCriados);
    if (rendasCriadas.length) await supabase.from("rendas").delete().in("id", rendasCriadas);
    await registrarErro({ origem: "boas-vindas", rota: "/boas-vindas", mensagem: motivo });
    return { mensagem: FALHA };
  }

  try {
    await garantirCategoriasPadrao(supabase, usuario.id);
  } catch {
    // Sem categorias as contas ficam "sem categoria"; não vale travar a configuração por isso.
  }
  const categorias = await listarCategorias().catch(() => []);
  const idDaCategoria = new Map(categorias.filter((c) => c.chave).map((c) => [c.chave as string, c.id]));

  for (const r of d.rendas) {
    const id = await inserirRendaMensal(supabase, usuario.id, {
      descricao: r.descricao,
      valor: r.valor,
      valorVariavel: r.variavel,
      data: diaNoMes(hoje, r.dia),
    });
    if (!id) return desfazer("renda não foi criada");
    rendasCriadas.push(id);
    if (!(await marcarRecebidosAte(supabase, id, hoje))) return desfazer("recebimento do mês não foi marcado");
  }

  for (const c of d.compromissos) {
    const modelo = c.modelo ? buscarModelo(c.modelo) : undefined;
    const id = await inserirCompromissoMensal(supabase, usuario.id, {
      descricao: c.descricao,
      valor: c.valor,
      valorVariavel: c.variavel,
      tipo: c.tipo,
      modelo: modelo?.chave,
      categoriaId: idDaCategoria.get(modelo?.categoria ?? "outros") ?? null,
      primeiroVencimento: diaNoMes(hoje, c.dia),
      parcelaAtual: c.parcelaAtual,
      totalParcelas: c.totalParcelas,
    });
    if (!id) return desfazer("compromisso não foi criado");
    compromissosCriados.push(id);
    if (!(await marcarPagosAte(supabase, id, hoje))) return desfazer("conta do mês não foi marcada como paga");
  }

  // Aceite: o da releitura agora e, se houver, o marcado no cadastro por e-mail (com a data de lá).
  const { data: auth } = await supabase.auth.getUser();
  const doCadastro = aceiteDoCadastro(auth.user?.user_metadata?.[CAMPO_ACEITE_CADASTRO]);
  const aceitos = await registrarAceites(supabase, usuario.id, [
    ...(doCadastro ? [{ origem: "cadastro" as const, ...doCadastro }] : []),
    { origem: "boas_vindas", termos: VERSAO_TERMOS, politica: VERSAO_POLITICA },
  ]);
  if (!aceitos) return desfazer("aceite dos termos não foi registrado");

  // Por último: com o perfil concluído, o app deixa de mandar para as boas-vindas.
  if (!(await gravarPerfil(supabase, usuario.id, { moeda: d.moeda, concluirBoasVindas: true }))) {
    return desfazer("perfil não foi gravado");
  }

  redirect("/dashboard?boas-vindas=1");
}
