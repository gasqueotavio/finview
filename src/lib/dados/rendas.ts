import "server-only";
import { getUsuario } from "@/lib/auth";
import { decifrar } from "@/lib/crypto";
import { createClient } from "@/lib/supabase/server";

export type { ResumoRenda } from "@/lib/financeiro";

export type Renda = {
  id: string;
  descricao: string;
  valor: number;
  valorVariavel: boolean;
  dia: number;
  /** Primeiro mês com recebimento, "AAAA-MM-01". */
  inicio: string;
  encerradaEm: string | null;
};

export type Recebimento = {
  id: string;
  /** null = recebimento avulso. */
  rendaId: string | null;
  descricao: string;
  valor: number;
  valorEstimado: boolean;
  dataPrevista: string;
  dataRecebimento: string | null;
  valorRecebido: number | null;
};

export async function listarRendas(): Promise<Renda[]> {
  const usuario = await getUsuario();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("rendas")
    .select("id, descricao_enc, valor, valor_variavel, dia_recebimento, inicio, encerrada_em")
    .order("criado_em");
  if (error) throw error;

  return data
    .map((r) => ({
      id: r.id,
      descricao: decifrar(r.descricao_enc, usuario.id),
      valor: Number(r.valor),
      valorVariavel: r.valor_variavel,
      dia: r.dia_recebimento,
      inicio: r.inicio,
      encerradaEm: r.encerrada_em,
    }))
    .sort((a, b) => b.valor - a.valor);
}

export async function obterRenda(id: string): Promise<Renda | null> {
  const rendas = await listarRendas();
  return rendas.find((r) => r.id === id) ?? null;
}

export async function listarRecebimentosDoMes(ano: number, mes: number): Promise<Recebimento[]> {
  const usuario = await getUsuario();
  const supabase = await createClient();
  const competencia = new Date(Date.UTC(ano, mes - 1, 1)).toISOString().slice(0, 10);

  const { data, error } = await supabase
    .from("recebimentos")
    .select("id, renda_id, descricao_enc, valor, valor_estimado, data_prevista, data_recebimento, valor_recebido")
    .eq("competencia", competencia)
    .order("data_prevista");
  if (error) throw error;

  return data.map((r) => ({
    id: r.id,
    rendaId: r.renda_id,
    descricao: decifrar(r.descricao_enc, usuario.id),
    valor: Number(r.valor),
    valorEstimado: r.valor_estimado,
    dataPrevista: r.data_prevista,
    dataRecebimento: r.data_recebimento,
    valorRecebido: r.valor_recebido === null ? null : Number(r.valor_recebido),
  }));
}
