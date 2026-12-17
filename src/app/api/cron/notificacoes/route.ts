import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { decifrar } from "@/shared/crypto";
import { hojeEmBrasilia } from "@/shared/formato";
import { juntarAvisosPorFatura, montarMensagem, type ContaAvisada, type TipoAviso } from "@/modules/notificacoes";
import { enviarPush } from "@/modules/notificacoes/server";
import { apagarArquivosPendentes } from "@/modules/lancamentos/server";
import { avisarDonoSeHouverProblema, limparRegistrosAntigos, registrarExecucao } from "@/modules/monitoramento/server";
import { createAdminClient } from "@/shared/db/admin";
import { erroDoBanco } from "@/shared/db/erro";

// Tarefas diárias, chamadas pelo cron da Vercel (vercel.json), que manda
// "Authorization: Bearer <CRON_SECRET>". Pode rodar mais de uma vez no dia:
// notificacoes_enviadas garante que a mesma conta não é avisada duas vezes.
//   1. Lembretes de vencimento (registrado em monitor_execucoes como "finview-lembretes").
//   2. Limpezas: avisos antigos, arquivos de comprovantes excluídos, registros do monitoramento.
//   3. Se alguma tarefa falhou ou parou de rodar, ou se houve erros no servidor, avisa o dono.

const TAREFA = "finview-lembretes";

function autorizado(request: NextRequest) {
  const segredo = process.env.CRON_SECRET;
  const recebido = request.headers.get("authorization") ?? "";
  if (!segredo) return false;
  const esperado = Buffer.from(`Bearer ${segredo}`);
  const atual = Buffer.from(recebido);
  return atual.length === esperado.length && timingSafeEqual(atual, esperado);
}

export async function GET(request: NextRequest) {
  if (!autorizado(request)) return new Response("Não autorizado", { status: 401 });

  const hoje = hojeEmBrasilia();
  let lembretes: Awaited<ReturnType<typeof enviarLembretes>> | { erro: string };
  try {
    lembretes = await registrarExecucao(TAREFA, async () => {
      const r = await enviarLembretes(hoje);
      return { resultado: r, resumo: `${r.pessoas} pessoas, ${r.enviadas} enviados, ${r.expiradas} expirados, ${r.falhas} falhas` };
    });
  } catch (erro) {
    console.error("Lembretes do dia falharam", erro);
    lembretes = { erro: "Falha ao enviar os lembretes" };
  }

  const { apagados } = await apagarArquivosPendentes();
  await limparRegistrosAntigos();
  // Esta execução já terminou e foi registrada: entra na conta normalmente.
  const saude = await avisarDonoSeHouverProblema();

  return Response.json(
    { dia: hoje, lembretes, arquivosApagados: apagados, problemas: saude.problemas.length, donoAvisado: saude.avisados },
    { status: "erro" in lembretes ? 500 : 200 },
  );
}

async function enviarLembretes(hoje: string) {
  const supabase = createAdminClient();

  const { data: pendentes, error } = await supabase.rpc("notificacoes_do_dia", { p_hoje: hoje });
  if (error) throw erroDoBanco(error);

  // Agrupa por pessoa: uma notificação por dia com todas as contas.
  const porUsuario = new Map<string, typeof pendentes>();
  for (const p of pendentes) porUsuario.set(p.user_id, [...(porUsuario.get(p.user_id) ?? []), p]);

  // Moeda de cada pessoa, para o valor na notificação (sem perfil: real).
  const { data: perfis } = await supabase.from("perfis").select("user_id, moeda").in("user_id", [...porUsuario.keys()]);
  const moedas = new Map((perfis ?? []).map((p) => [p.user_id, p.moeda]));

  let enviadas = 0;
  let expiradas = 0;
  let falhas = 0;

  for (const [userId, contas] of porUsuario) {
    const { data: inscricoes, error: erroInscricoes } = await supabase
      .from("push_inscricoes")
      .select("id, endpoint, p256dh, auth")
      .eq("user_id", userId);
    if (erroInscricoes || inscricoes.length === 0) continue;

    let avisos: ContaAvisada[];
    try {
      // Gastos no cartão: um aviso por fatura ("Fatura Nubank"), não um por compra.
      avisos = juntarAvisosPorFatura(
        contas.map((c) => ({
          descricao: decifrar(c.descricao_enc, userId),
          valor: Number(c.valor),
          estimado: c.valor_estimado,
          vencimento: c.data_vencimento,
          tipo: c.tipo as TipoAviso,
          cartao: c.cartao_id && c.cartao_nome_enc ? { id: c.cartao_id, nome: decifrar(c.cartao_nome_enc, userId) } : null,
        })),
      );
    } catch {
      falhas++;
      continue;
    }
    const mensagem = montarMensagem(avisos, contas[0].mostrar_detalhes, moedas.get(userId));

    let algumEntregue = false;
    for (const inscricao of inscricoes) {
      const resultado = await enviarPush(inscricao, mensagem);
      if (resultado === "ok") {
        algumEntregue = true;
        enviadas++;
      } else if (resultado === "expirada") {
        expiradas++;
        await supabase.from("push_inscricoes").delete().eq("id", inscricao.id);
      } else {
        falhas++;
      }
    }

    // Só marca como avisado se chegou em pelo menos um aparelho (senão tenta na próxima execução).
    if (algumEntregue) {
      await supabase.from("notificacoes_enviadas").upsert(
        contas.map((c) => ({ lancamento_id: c.lancamento_id, tipo: c.tipo, dia: hoje, user_id: userId })),
        { onConflict: "lancamento_id,tipo,dia", ignoreDuplicates: true },
      );
    }
  }

  // Histórico de avisos só serve para o dia; guarda 30 dias por segurança e limpa o resto.
  const limite = new Date(`${hoje}T00:00:00Z`);
  limite.setUTCDate(limite.getUTCDate() - 30);
  await supabase.from("notificacoes_enviadas").delete().lt("dia", limite.toISOString().slice(0, 10));

  return { pessoas: porUsuario.size, enviadas, expiradas, falhas };
}
