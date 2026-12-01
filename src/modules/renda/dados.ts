import "server-only";
import { getUsuario } from "@/shared/sessao";
import { decifrar } from "@/shared/crypto";
import { createClient } from "@/shared/db/server";

import type { Recebimento, Renda } from "./dominio";
import { erroDoBanco } from "@/shared/db/erro";

export async function listarRendas(): Promise<Renda[]> {
  const usuario = await getUsuario();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("rendas")
    .select("id, descricao_enc, valor, valor_variavel, dia_recebimento, inicio, encerrada_em")
    .order("criado_em");
  if (error) throw erroDoBanco(error);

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
  if (error) throw erroDoBanco(error);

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

/**
 * O que entra em cada mês do período, sem decifrar nada (só valores): "AAAA-MM" → total.
 * O recebido conta pelo valor real; o que falta receber, pelo previsto.
 * `de` e `ate`: primeiro dia do mês ("AAAA-MM-01"), inclusive.
 */
export async function entradasPorMes(de: string, ate: string): Promise<Map<string, { total: number; estimado: boolean }>> {
  await getUsuario();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("recebimentos")
    .select("competencia, valor, valor_estimado, valor_recebido")
    .gte("competencia", de)
    .lte("competencia", ate);
  if (error) throw erroDoBanco(error);

  const porMes = new Map<string, { centavos: number; estimado: boolean }>();
  for (const r of data) {
    const mes = r.competencia.slice(0, 7);
    const atual = porMes.get(mes) ?? { centavos: 0, estimado: false };
    const valor = r.valor_recebido !== null ? Number(r.valor_recebido) : Number(r.valor);
    porMes.set(mes, {
      centavos: atual.centavos + Math.round(valor * 100),
      estimado: atual.estimado || (r.valor_recebido === null && r.valor_estimado),
    });
  }
  return new Map([...porMes].map(([mes, v]) => [mes, { total: v.centavos / 100, estimado: v.estimado }]));
}
