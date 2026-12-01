import "server-only";
import { createAdminClient } from "@/shared/db/admin";
import { erroDoBanco } from "@/shared/db/erro";
import { enviarPush } from "@/modules/notificacoes/server";
import { ehDono, listarProblemas, type TarefaAgendada } from "./regras";

export type ErroRegistrado = { quando: string; origem: string; rota: string | null; digest: string | null; mensagem: string; ambiente: string };

export type Saude = {
  tarefas: (TarefaAgendada & { onde: "banco" | "vercel"; agenda: string | null; falhas7Dias: number | null })[];
  erros: ErroRegistrado[];
  errosUltimas24h: number;
  problemas: string[];
};

/** Execução da aplicação sem fim há mais de 1 h: o processo morreu no meio (timeout, deploy...). */
const INTERROMPIDA_APOS_MS = 3_600_000;

export async function obterSaude(agora = new Date()): Promise<Saude> {
  const admin = createAdminClient();
  const ontem = new Date(agora.getTime() - 24 * 3_600_000).toISOString();

  const [cron, execucoes, erros, contagem] = await Promise.all([
    admin.rpc("monitor_tarefas_agendadas"),
    admin.from("monitor_execucoes").select("tarefa, inicio, fim, ok, detalhe").order("inicio", { ascending: false }).limit(200),
    admin.from("monitor_erros").select("quando, origem, rota, digest, mensagem, ambiente").order("quando", { ascending: false }).limit(30),
    admin.from("monitor_erros").select("id", { count: "exact", head: true }).gte("quando", ontem),
  ]);
  if (cron.error) throw erroDoBanco(cron.error);
  if (execucoes.error) throw erroDoBanco(execucoes.error);
  if (erros.error) throw erroDoBanco(erros.error);
  if (contagem.error) throw erroDoBanco(contagem.error);

  const tarefasBanco: Saude["tarefas"] = cron.data.map((t) => ({
    tarefa: t.tarefa,
    onde: "banco",
    agenda: t.agenda,
    ativa: t.ativa,
    ultimaExecucao: t.ultima_execucao,
    ultimoStatus: t.ultimo_status,
    ultimaMensagem: t.ultima_mensagem,
    falhas7Dias: t.falhas_7_dias,
  }));

  // Tarefas da aplicação: a execução mais recente de cada uma.
  const porTarefa = new Map<string, (typeof execucoes.data)[number]>();
  for (const e of execucoes.data) if (!porTarefa.has(e.tarefa)) porTarefa.set(e.tarefa, e);
  const tarefasApp: Saude["tarefas"] = [...porTarefa.values()].map((e) => {
    const interrompida = e.ok === null && agora.getTime() - new Date(e.inicio).getTime() > INTERROMPIDA_APOS_MS;
    return {
      tarefa: e.tarefa,
      onde: "vercel",
      agenda: null,
      ativa: true,
      ultimaExecucao: e.inicio,
      ultimoStatus: e.ok === null ? (interrompida ? "falha" : "rodando") : e.ok ? "ok" : "falha",
      ultimaMensagem: interrompida ? "Começou e não terminou (o processo parou no meio)." : e.detalhe,
      falhas7Dias: execucoes.data.filter(
        (x) => x.tarefa === e.tarefa && x.ok === false && agora.getTime() - new Date(x.inicio).getTime() < 7 * 24 * 3_600_000,
      ).length,
    };
  });

  const tarefas = [...tarefasBanco, ...tarefasApp];
  const errosUltimas24h = contagem.count ?? 0;
  return { tarefas, erros: erros.data, errosUltimas24h, problemas: listarProblemas({ tarefas, errosUltimas24h, agora }) };
}

/**
 * Manda os problemas para os celulares e computadores do dono (FINVIEW_EMAILS_DONO), pela
 * mesma infraestrutura dos lembretes. Sem detalhes na notificação: eles ficam em Minha conta.
 * `ignorar`: tarefa que está rodando agora (a que chamou) e ainda não terminou.
 */
export async function avisarDonoSeHouverProblema(ignorar?: string): Promise<{ problemas: string[]; avisados: number }> {
  try {
    const saude = await obterSaude();
    const problemas = ignorar
      ? listarProblemas({
          tarefas: saude.tarefas.filter((t) => t.tarefa !== ignorar),
          errosUltimas24h: saude.errosUltimas24h,
          agora: new Date(),
        })
      : saude.problemas;
    if (problemas.length === 0) return { problemas, avisados: 0 };

    const admin = createAdminClient();
    // Em páginas: com mais de 1000 contas, o dono pode não estar na primeira.
    const donos: string[] = [];
    for (let pagina = 1; ; pagina++) {
      const { data: usuarios, error } = await admin.auth.admin.listUsers({ page: pagina, perPage: 1000 });
      if (error) throw error;
      donos.push(...usuarios.users.filter((u) => u.email && ehDono(u.email)).map((u) => u.id));
      if (usuarios.users.length < 1000) break;
    }
    if (donos.length === 0) return { problemas, avisados: 0 };

    const { data: inscricoes, error: erroInscricoes } = await admin.from("push_inscricoes").select("endpoint, p256dh, auth").in("user_id", donos);
    if (erroInscricoes) throw erroInscricoes;

    let avisados = 0;
    for (const inscricao of inscricoes) {
      const r = await enviarPush(inscricao, {
        titulo: problemas.length === 1 ? "FinView: 1 problema" : `FinView: ${problemas.length} problemas`,
        corpo: problemas.slice(0, 3).join(" · "),
        url: "/conta#saude",
        tag: "finview-saude",
      });
      if (r === "ok") avisados++;
    }
    return { problemas, avisados };
  } catch (falha) {
    console.error("avisarDonoSeHouverProblema falhou", falha);
    return { problemas: [], avisados: 0 };
  }
}
