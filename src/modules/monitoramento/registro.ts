import "server-only";
import { createAdminClient } from "@/shared/db/admin";
import { limparMensagem, limparRota } from "./regras";

// Gravação do monitoramento. Usa a chave de serviço (as tabelas não são acessíveis pelo
// usuário) e nunca lança: registrar um erro não pode derrubar o que estava rodando.

/** Grava um erro do servidor (chamado pelo onRequestError em src/instrumentation.ts). */
export async function registrarErro(erro: { origem: string; rota?: string; digest?: string; mensagem: string }) {
  try {
    await createAdminClient()
      .from("monitor_erros")
      .insert({
        origem: erro.origem.slice(0, 20),
        rota: erro.rota ? limparRota(erro.rota) : null,
        digest: erro.digest?.slice(0, 100) ?? null,
        mensagem: limparMensagem(erro.mensagem),
        ambiente: (process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "desconhecido").slice(0, 20),
      });
  } catch (falha) {
    // Sem SUPABASE_SECRET_KEY ou banco fora do ar: fica só no log do servidor.
    console.error("registrarErro falhou", falha);
  }
}

/**
 * Roda uma tarefa agendada e grava quando começou, terminou e se deu certo.
 * `executar` devolve um resumo curto (ex.: "12 avisos enviados"); se lançar, a execução
 * fica como falha com a mensagem do erro, e o erro segue para quem chamou.
 */
export async function registrarExecucao<T>(tarefa: string, executar: () => Promise<{ resultado: T; resumo: string }>) {
  const admin = (() => {
    try {
      return createAdminClient();
    } catch {
      return null;
    }
  })();

  let id: number | null = null;
  if (admin) {
    const { data } = await admin.from("monitor_execucoes").insert({ tarefa }).select("id").single();
    id = data?.id ?? null;
  }
  const terminar = async (ok: boolean, detalhe: string) => {
    if (!admin || id === null) return;
    await admin
      .from("monitor_execucoes")
      .update({ fim: new Date().toISOString(), ok, detalhe: detalhe.slice(0, 1000) })
      .eq("id", id);
  };

  try {
    const { resultado, resumo } = await executar();
    await terminar(true, resumo);
    return resultado;
  } catch (erro) {
    await terminar(false, limparMensagem(erro instanceof Error ? erro.message : String(erro)));
    throw erro;
  }
}

export type TipoEventoSeguranca =
  | "login"
  | "login_google"
  | "login_falhou"
  | "codigo_falhou"
  | "codigo_recuperacao_usado"
  | "senha_trocada"
  | "duas_etapas_ativada"
  | "duas_etapas_desativada"
  | "dados_exportados"
  | "conta_excluida";

/**
 * Grava um evento de segurança para o painel de administração (só o tipo, a conta e a hora).
 * Numa falha de login passe o e-mail digitado: o banco acha a conta por ele e não o guarda.
 * `null`: evento sem conta (a conta acabou de ser excluída).
 */
export async function registrarEventoSeguranca(tipo: TipoEventoSeguranca, conta: { userId: string } | { email: string } | null) {
  try {
    const { error } = await createAdminClient().rpc("registrar_evento_seguranca", {
      p_tipo: tipo,
      ...(conta === null ? {} : "userId" in conta ? { p_user: conta.userId } : { p_email: conta.email }),
    });
    if (error) console.error("registrarEventoSeguranca falhou", error.message);
  } catch (falha) {
    console.error("registrarEventoSeguranca falhou", falha);
  }
}

/** Apaga o que passou de 30 dias, e os eventos de segurança e a auditoria do painel que passaram do prazo (cron diário). */
export async function limparRegistrosAntigos() {
  try {
    const admin = createAdminClient();
    const limite = new Date(Date.now() - 30 * 24 * 3_600_000).toISOString();
    await Promise.all([
      admin.from("monitor_erros").delete().lt("quando", limite),
      admin.from("monitor_execucoes").delete().lt("inicio", limite),
      admin.rpc("limpar_eventos_antigos"),
    ]);
  } catch (falha) {
    console.error("limparRegistrosAntigos falhou", falha);
  }
}
