import "server-only";
import { getUsuario } from "@/shared/sessao";
import type { Frequencia, TipoCompromisso } from "./catalogo";
import { decifrar, decifrarOpcional } from "@/shared/crypto";
import { createClient } from "@/shared/db/server";
import type { LinhaCompromissoResumo, SemNulos } from "@/shared/db/views";
import { erroDoBanco } from "@/shared/db/erro";

// Itens do catálogo que o usuário já tem como compromisso ativo.
export async function modelosCadastrados(): Promise<Set<string>> {
  const usuario = await getUsuario();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("compromissos")
    .select("modelo_enc")
    .eq("status", "ativo")
    .not("modelo_enc", "is", null);
  if (error) throw erroDoBanco(error);

  return new Set(data.map((c) => decifrar(c.modelo_enc, usuario.id)));
}

export type ResumoCompromisso = {
  id: string;
  tipo: TipoCompromisso;
  categoriaId: string | null;
  descricao: string;
  frequencia: Frequencia;
  valorParcela: number;
  valorVariavel: boolean;
  totalParcelas: number | null;
  valorAnual: number | null;
  parcelasPorAno: number | null;
  status: "ativo" | "quitado" | "cancelado";
  encerradoEm: string | null;
  parcelasPagas: number;
  parcelasAtrasadas: number;
  totalPago: number;
  saldoDevedor: number | null;
  /** O saldo vem do número informado pelo usuário (extrato do banco), e não da conta das parcelas. */
  saldoInformado: boolean;
  /** Juros ao mês (%) usados no saldo; null = sem juros. */
  taxaJuros: number | null;
  proximoVencimento: string | null;
  /** Quanto pesa por mês, convertendo frequências e contas anuais para base mensal. */
  equivalenteMensal: number;
};

const MESES: Record<Frequencia, number> = { mensal: 1, bimestral: 2, trimestral: 3, semestral: 6, anual: 12 };

export async function listarCompromissos(): Promise<ResumoCompromisso[]> {
  const usuario = await getUsuario();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("vw_compromissos_resumo")
    .select(
      "id, tipo, categoria_id, descricao_enc, frequencia, valor_parcela, valor_variavel, total_parcelas, valor_anual, parcelas_por_ano, status, encerrado_em, parcelas_pagas, parcelas_atrasadas, total_pago, saldo_devedor, saldo_informado, taxa_juros_mensal, proximo_vencimento",
    );
  if (error) throw erroDoBanco(error);

  return (data as LinhaCompromissoResumo[])
    .map((c) => {
      const valorParcela = Number(c.valor_parcela);
      const valorAnual = c.valor_anual === null ? null : Number(c.valor_anual);
      return {
        id: c.id,
        tipo: c.tipo,
        categoriaId: c.categoria_id,
        descricao: decifrar(c.descricao_enc, usuario.id),
        frequencia: c.frequencia,
        valorParcela,
        valorVariavel: c.valor_variavel,
        totalParcelas: c.total_parcelas,
        valorAnual,
        parcelasPorAno: c.parcelas_por_ano,
        status: c.status,
        encerradoEm: c.encerrado_em,
        parcelasPagas: Number(c.parcelas_pagas),
        parcelasAtrasadas: Number(c.parcelas_atrasadas),
        totalPago: Number(c.total_pago),
        saldoDevedor: c.saldo_devedor === null ? null : Number(c.saldo_devedor),
        saldoInformado: c.saldo_informado !== null,
        taxaJuros: c.taxa_juros_mensal === null ? null : Number(c.taxa_juros_mensal),
        proximoVencimento: c.proximo_vencimento,
        equivalenteMensal:
          Math.round(((valorAnual !== null ? valorAnual / 12 : valorParcela / MESES[c.frequencia as Frequencia])) * 100) / 100,
      };
    })
    .sort((a, b) => (a.proximoVencimento ?? "9999").localeCompare(b.proximoVencimento ?? "9999"));
}

export type CompromissoEditavel = {
  id: string;
  tipo: TipoCompromisso;
  status: "ativo" | "quitado" | "cancelado";
  categoriaId: string | null;
  descricao: string;
  observacao: string | null;
  valorParcela: number;
  valorVariavel: boolean;
  /** Quantas parcelas pagas seriam apagadas junto, se o compromisso for excluído. */
  parcelasPagas: number;
  /** Saldo devedor atual (informado e já descontado, ou estimado pelas parcelas). */
  saldoDevedor: number | null;
  saldoInformadoEm: string | null;
  taxaJuros: number | null;
  /** A taxa foi calculada pelo app (saldo + parcelas), não informada do contrato. */
  taxaEstimada: boolean;
  /** Cartão em que é cobrado (as parcelas entram na fatura dele). */
  cartaoId: string | null;
};

export async function obterCompromisso(id: string): Promise<CompromissoEditavel | null> {
  const usuario = await getUsuario();
  const supabase = await createClient();

  const { data: c, error } = await supabase
    .from("vw_compromissos_resumo")
    .select("id, tipo, status, categoria_id, descricao_enc, observacao_enc, valor_parcela, valor_variavel, saldo_devedor, saldo_informado_em, taxa_juros_mensal, taxa_estimada")
    .eq("id", id)
    .maybeSingle();
  if (error) throw erroDoBanco(error);
  if (!c) return null;
  const linha = c as SemNulos<typeof c, "id" | "tipo" | "status" | "descricao_enc" | "valor_parcela" | "valor_variavel">;

  // vw_compromissos_resumo é anterior à coluna cartao_id (c.* foi expandido na criação).
  const [{ count, error: erroContagem }, { data: cartao, error: erroCartao }] = await Promise.all([
    supabase.from("lancamentos").select("id", { count: "exact", head: true }).eq("compromisso_id", id).eq("status", "pago"),
    supabase.from("compromissos").select("cartao_id").eq("id", id).single(),
  ]);
  if (erroContagem) throw erroDoBanco(erroContagem);
  if (erroCartao) throw erroDoBanco(erroCartao);

  return {
    id: linha.id,
    tipo: linha.tipo,
    status: linha.status,
    categoriaId: linha.categoria_id,
    descricao: decifrar(linha.descricao_enc, usuario.id),
    observacao: decifrarOpcional(linha.observacao_enc, usuario.id),
    valorParcela: Number(linha.valor_parcela),
    valorVariavel: linha.valor_variavel,
    parcelasPagas: count ?? 0,
    saldoDevedor: linha.saldo_devedor === null ? null : Number(linha.saldo_devedor),
    saldoInformadoEm: linha.saldo_informado_em,
    taxaJuros: linha.taxa_juros_mensal === null ? null : Number(linha.taxa_juros_mensal),
    taxaEstimada: Boolean(linha.taxa_estimada),
    cartaoId: cartao.cartao_id,
  };
}
