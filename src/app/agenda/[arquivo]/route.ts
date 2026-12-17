import type { NextRequest } from "next/server";
import { gerarIcs, hashDoToken } from "@/modules/notificacoes/server";
import { juntarEventosPorFatura } from "@/modules/notificacoes";
import { decifrar } from "@/shared/crypto";
import { createPublicClient } from "@/shared/db/publico";

// Link de agenda (.ics) assinado pelo Google Agenda, Apple Calendar, Outlook...
// Não usa sessão: quem tem o link vê as contas, por isso o token é longo e pode ser trocado.
export async function GET(_request: NextRequest, { params }: RouteContext<"/agenda/[arquivo]">) {
  const { arquivo } = await params;
  const token = /^([A-Za-z0-9_-]{43})\.ics$/.exec(arquivo)?.[1];
  if (!token) return new Response("Não encontrado", { status: 404 });

  const supabase = createPublicClient();
  const hash = hashDoToken(token);
  const [{ data, error }, { data: moeda }] = await Promise.all([
    supabase.rpc("feed_agenda", { p_token_hash: hash }),
    // Sem a moeda (falha da consulta), os valores saem em reais.
    supabase.rpc("moeda_da_agenda", { p_token_hash: hash }),
  ]);
  if (error) return new Response("Erro ao gerar a agenda", { status: 500 });
  // Link trocado/desativado e conta sem lançamentos dão a mesma agenda vazia:
  // a resposta não revela se um token existe.

  // Gastos no cartão: um evento por fatura ("Fatura Nubank"), não um por compra.
  const eventos = juntarEventosPorFatura(
    data.map((l) => ({
      id: l.lancamento_id,
      descricao: decifrar(l.descricao_enc, l.user_id),
      valor: Number(l.status === "pago" && l.valor_pago !== null ? l.valor_pago : l.valor),
      estimado: l.valor_estimado,
      paga: l.status === "pago",
      vencimento: l.data_vencimento,
      cartao: l.cartao_id && l.cartao_nome_enc ? { id: l.cartao_id, nome: decifrar(l.cartao_nome_enc, l.user_id) } : null,
    })),
  );
  const ics = gerarIcs(eventos, { siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "", moeda: moeda ?? undefined });

  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="finview.ics"',
      // Dado pessoal: sem cache compartilhado (CDN); o app de agenda pode guardar por 1h.
      "Cache-Control": "private, max-age=3600",
      "X-Robots-Tag": "noindex",
    },
  });
}
