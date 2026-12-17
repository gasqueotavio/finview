import "server-only";
import { getUsuario } from "@/shared/sessao";
import { decifrar, decifrarOpcional } from "@/shared/crypto";
import { createClient } from "@/shared/db/server";
import { createAdminClient } from "@/shared/db/admin";
import { obterSegundoFator } from "./segundo-fator";
import { erroDoBanco } from "@/shared/db/erro";

// O PostgREST devolve no máximo 1000 linhas por consulta; busca em páginas até acabar.
const PAGINA = 1000;

async function todas<T>(buscar: (de: number, ate: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const linhas: T[] = [];
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await buscar(de, de + PAGINA - 1);
    if (error) throw erroDoBanco(error);
    linhas.push(...(data ?? []));
    if (!data || data.length < PAGINA) return linhas;
  }
}

/**
 * Portabilidade (LGPD, art. 18, V): todos os dados do usuário, já decifrados, em formato legível.
 * Valores em reais como número; datas em "AAAA-MM-DD".
 */
export async function exportarMeusDados() {
  const usuario = await getUsuario();
  const supabase = await createClient();

  const [
    { data: preferencias, error: erroPreferencias },
    { data: aparelhos, error: erroAparelhos },
    { data: aceiteIA, error: erroAceite },
    { data: usoIA, error: erroUso },
  ] = await Promise.all([
    supabase.from("notificacao_preferencias").select("no_dia, um_dia_antes, tres_dias_antes, atrasadas, mostrar_detalhes").maybeSingle(),
    supabase.from("push_inscricoes").select("dispositivo, criado_em").order("criado_em"),
    supabase.from("ia_consentimentos").select("aceito_em").maybeSingle(),
    supabase.from("ia_uso").select("dia, leituras").order("dia"),
  ]);
  if (erroPreferencias) throw erroDoBanco(erroPreferencias);
  if (erroAparelhos) throw erroDoBanco(erroAparelhos);
  if (erroAceite) throw erroDoBanco(erroAceite);
  if (erroUso) throw erroDoBanco(erroUso);

  // Dados da conta no Auth (criação, formas de login, aceite da Política), o link de agenda,
  // o perfil (moeda, boas-vindas) e o registro de cada aceite dos Termos e da Política.
  const [{ data: auth, error: erroAuth }, { data: agenda, error: erroAgenda }, { data: perfil, error: erroPerfil }, { data: aceites, error: erroAceites }] =
    await Promise.all([
      supabase.auth.getUser(),
      supabase.from("agenda_links").select("criado_em").maybeSingle(),
      supabase.from("perfis").select("moeda, onboarding_concluido_em, criado_em").maybeSingle(),
      supabase.from("aceites_termos").select("termos_versao, politica_versao, origem, aceito_em").order("aceito_em"),
    ]);
  if (erroAuth) throw erroDoBanco(erroAuth);
  if (erroAgenda) throw erroDoBanco(erroAgenda);
  if (erroPerfil) throw erroDoBanco(erroPerfil);
  if (erroAceites) throw erroDoBanco(erroAceites);

  // Avisos enviados: a tabela é só do servidor (o RLS não deixa o usuário ler). Busca com a chave
  // de serviço, sempre filtrando pelo id de quem está logado.
  const admin = createAdminClient();
  // Eventos de segurança (logins, troca de senha...): também só do servidor.
  const eventosSeguranca = await todas((de, ate) =>
    admin.from("eventos_seguranca").select("quando, tipo").eq("user_id", usuario.id).order("quando").range(de, ate),
  );
  const avisosEnviados = await todas((de, ate) =>
    admin
      .from("notificacoes_enviadas")
      .select("lancamento_id, tipo, dia")
      .eq("user_id", usuario.id)
      .order("dia")
      .range(de, ate),
  );

  const [categorias, compromissos, lancamentos, rendas, recebimentos, comprovantes, cartoes] = await Promise.all([
    todas((de, ate) =>
      supabase.from("categorias").select("id, chave, nome_enc, cor, arquivada, criado_em").order("criado_em").range(de, ate),
    ),
    todas((de, ate) =>
      supabase
        .from("compromissos")
        .select(
          "id, categoria_id, cartao_id, tipo, frequencia, descricao_enc, observacao_enc, modelo_enc, valor_parcela, valor_anual, parcelas_por_ano, valor_variavel, total_parcelas, primeira_parcela, data_vencimento_inicial, saldo_informado, saldo_informado_em, taxa_juros_mensal, taxa_estimada, status, encerrado_em, criado_em",
        )
        .order("criado_em")
        .range(de, ate),
    ),
    todas((de, ate) =>
      supabase
        .from("lancamentos")
        .select(
          "id, compromisso_id, categoria_id, tipo, descricao_enc, observacao_enc, codigo_pagamento_enc, cartao_id, data_compra, ajuste_fatura, valor, valor_estimado, valor_pago, data_vencimento, data_pagamento, numero_parcela, ano_referencia, status, criado_em",
        )
        .order("data_vencimento")
        .order("id")
        .range(de, ate),
    ),
    todas((de, ate) =>
      supabase
        .from("rendas")
        .select("id, descricao_enc, valor, valor_variavel, dia_recebimento, inicio, encerrada_em, criado_em")
        .order("criado_em")
        .range(de, ate),
    ),
    todas((de, ate) =>
      supabase
        .from("recebimentos")
        .select("id, renda_id, descricao_enc, valor, valor_estimado, competencia, data_prevista, data_recebimento, valor_recebido, criado_em")
        .order("data_prevista")
        .order("id")
        .range(de, ate),
    ),
    todas((de, ate) =>
      supabase.from("comprovantes").select("id, lancamento_id, nome_enc, tipo, tamanho, criado_em").order("criado_em").range(de, ate),
    ),
    todas((de, ate) =>
      supabase
        .from("cartoes")
        .select("id, nome_enc, dia_fechamento, dia_vencimento, cor, arquivado, criado_em")
        .order("criado_em")
        .range(de, ate),
    ),
  ]);

  const segundoFator = await obterSegundoFator();
  const id = usuario.id;
  return {
    sobre: `Exportação dos seus dados no FinView (LGPD, art. 18, V). Valores na moeda da conta (${perfil?.moeda ?? "BRL"}); datas no formato AAAA-MM-DD.`,
    gerado_em: new Date().toISOString(),
    conta: {
      email: usuario.email,
      criada_em: auth.user?.created_at ?? null,
      formas_de_login: [...new Set((auth.user?.identities ?? []).map((i) => i.provider))],
      politica_de_privacidade_aceita: auth.user?.user_metadata?.politica_vista ?? null,
      verificacao_em_duas_etapas: segundoFator.ativo,
      codigo_de_recuperacao_criado_em: segundoFator.codigoCriadoEm,
      moeda: perfil?.moeda ?? "BRL",
      boas_vindas_concluidas_em: perfil?.onboarding_concluido_em ?? null,
    },
    aceites_dos_termos: aceites.map((a) => ({
      termos_de_uso: a.termos_versao,
      politica_de_privacidade: a.politica_versao,
      onde: a.origem === "cadastro" ? "cadastro" : "boas-vindas",
      aceito_em: a.aceito_em,
    })),
    link_de_agenda: { ativo: agenda !== null, criado_em: agenda?.criado_em ?? null },
    eventos_de_seguranca: eventosSeguranca.map((e) => ({ quando: e.quando, tipo: e.tipo })),
    avisos_enviados: avisosEnviados.map((a) => ({ lancamento_id: a.lancamento_id, tipo: a.tipo, dia: a.dia })),
    notificacoes: {
      preferencias,
      aparelhos: aparelhos.map((a) => ({ aparelho: a.dispositivo, ativado_em: a.criado_em })),
    },
    leitura_com_ia: {
      aceite_em: aceiteIA?.aceito_em ?? null,
      leituras_por_dia: usoIA,
    },
    categorias: categorias.map((c) => ({
      id: c.id,
      nome: decifrar(c.nome_enc, id),
      cor: c.cor,
      padrao_do_catalogo: c.chave !== null,
      arquivada: c.arquivada,
      criada_em: c.criado_em,
    })),
    compromissos: compromissos.map((c) => ({
      id: c.id,
      descricao: decifrar(c.descricao_enc, id),
      observacao: decifrarOpcional(c.observacao_enc, id),
      item_do_catalogo: decifrarOpcional(c.modelo_enc, id),
      categoria_id: c.categoria_id,
      cartao_id: c.cartao_id,
      tipo: c.tipo,
      frequencia: c.frequencia,
      valor_por_cobranca: Number(c.valor_parcela),
      valor_anual: c.valor_anual === null ? null : Number(c.valor_anual),
      parcelas_por_ano: c.parcelas_por_ano,
      valor_variavel: c.valor_variavel,
      total_parcelas: c.total_parcelas,
      primeira_parcela: c.primeira_parcela,
      primeiro_vencimento: c.data_vencimento_inicial,
      saldo_devedor_informado: c.saldo_informado === null ? null : Number(c.saldo_informado),
      saldo_informado_em: c.saldo_informado_em,
      juros_ao_mes_percentual: c.taxa_juros_mensal === null ? null : Number(c.taxa_juros_mensal),
      juros_estimados_pelo_app: c.taxa_estimada,
      status: c.status,
      encerrado_em: c.encerrado_em,
      criado_em: c.criado_em,
    })),
    lancamentos: lancamentos.map((l) => ({
      id: l.id,
      descricao: decifrar(l.descricao_enc, id),
      observacao: decifrarOpcional(l.observacao_enc, id),
      codigo_para_pagamento: decifrarOpcional(l.codigo_pagamento_enc, id),
      cartao_id: l.cartao_id,
      data_da_compra: l.data_compra,
      ajuste_da_fatura: l.ajuste_fatura,
      compromisso_id: l.compromisso_id,
      categoria_id: l.categoria_id,
      tipo: l.tipo,
      valor: Number(l.valor),
      valor_estimado: l.valor_estimado,
      valor_pago: l.valor_pago === null ? null : Number(l.valor_pago),
      vencimento: l.data_vencimento,
      pago_em: l.data_pagamento,
      numero_parcela: l.numero_parcela,
      ano_referencia: l.ano_referencia,
      status: l.status,
      criado_em: l.criado_em,
    })),
    // Os arquivos em si não entram no JSON (seriam vários MB em base64): cada um abre, já
    // decifrado, no endereço indicado, com a sessão da própria pessoa.
    cartoes: cartoes.map((c) => ({
      id: c.id,
      apelido: decifrar(c.nome_enc, id),
      dia_de_fechamento: c.dia_fechamento,
      dia_de_vencimento: c.dia_vencimento,
      cor: c.cor,
      arquivado: c.arquivado,
      criado_em: c.criado_em,
    })),
    comprovantes: comprovantes.map((c) => ({
      id: c.id,
      lancamento_id: c.lancamento_id,
      nome: decifrar(c.nome_enc, id),
      tipo: c.tipo,
      tamanho_em_bytes: c.tamanho,
      baixar_em: `/comprovantes/${c.id}?baixar`,
      anexado_em: c.criado_em,
    })),
    rendas: rendas.map((r) => ({
      id: r.id,
      descricao: decifrar(r.descricao_enc, id),
      valor_por_mes: Number(r.valor),
      valor_variavel: r.valor_variavel,
      dia_do_recebimento: r.dia_recebimento,
      primeiro_mes: r.inicio,
      encerrada_em: r.encerrada_em,
      criada_em: r.criado_em,
    })),
    recebimentos: recebimentos.map((r) => ({
      id: r.id,
      descricao: decifrar(r.descricao_enc, id),
      renda_id: r.renda_id,
      valor_previsto: Number(r.valor),
      valor_estimado: r.valor_estimado,
      mes: r.competencia,
      data_prevista: r.data_prevista,
      recebido_em: r.data_recebimento,
      valor_recebido: r.valor_recebido === null ? null : Number(r.valor_recebido),
      criado_em: r.criado_em,
    })),
  };
}
