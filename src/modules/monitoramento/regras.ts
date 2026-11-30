// Regras puras do monitoramento (sem banco): o que gravar de um erro e o que conta como problema.

/** Tarefas que precisam rodar todo dia. Mais de 26 h sem rodar (a de ontem + folga) é problema. */
export const HORAS_SEM_RODAR = 26;

/**
 * Mensagem técnica do erro, sem dados da pessoa. Os erros do banco podem trazer a linha que
 * falhou ("Failing row contains (..., 1250.00, ...)") e detalhes com valores: isso sai.
 */
export function limparMensagem(mensagem: string) {
  return (
    mensagem
      // Texto acrescentado por erroDoBanco(): "(detalhe: ...)" e "(dica: ...)".
      .replace(/\s*\(detalhe: [\s\S]*?\)(?=\s*\(dica: |\s*$)/g, "")
      .replace(/\s*\(dica: [\s\S]*\)\s*$/g, "")
      .replace(/Failing row contains[\s\S]*/gi, "")
      .replace(/Key \([^)]*\)=\([^)]*\)/g, "Key (...)=(...)")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 500) || "Erro sem mensagem"
  );
}

/** Caminho sem a query string (os filtros da busca podem ter texto digitado pela pessoa). */
export const limparRota = (rota: string) => rota.split("?")[0].slice(0, 300);

export type TarefaAgendada = {
  tarefa: string;
  ativa: boolean;
  ultimaExecucao: string | null;
  /** "succeeded", "failed", "running"... (pg_cron) ou "ok"/"falha" (tarefas da aplicação). */
  ultimoStatus: string | null;
  ultimaMensagem: string | null;
};

const horasDesde = (iso: string, agora: Date) => (agora.getTime() - new Date(iso).getTime()) / 3_600_000;

/** Lista curta do que está errado, para o aviso no celular e o topo do quadro. Vazia = tudo bem. */
export function listarProblemas({ tarefas, errosUltimas24h, agora }: { tarefas: TarefaAgendada[]; errosUltimas24h: number; agora: Date }) {
  const problemas: string[] = [];
  for (const t of tarefas) {
    if (!t.ativa) problemas.push(`${t.tarefa} está desativada`);
    else if (!t.ultimaExecucao) problemas.push(`${t.tarefa} nunca rodou`);
    else if (t.ultimoStatus === "failed" || t.ultimoStatus === "falha") problemas.push(`${t.tarefa} falhou na última execução`);
    else if (horasDesde(t.ultimaExecucao, agora) > HORAS_SEM_RODAR) problemas.push(`${t.tarefa} não roda há mais de ${HORAS_SEM_RODAR} h`);
  }
  if (errosUltimas24h > 0) problemas.push(`${errosUltimas24h} ${errosUltimas24h === 1 ? "erro" : "erros"} no servidor nas últimas 24 h`);
  return problemas;
}

/** E-mails que veem o quadro de saúde e recebem os avisos (FINVIEW_EMAILS_DONO, separados por vírgula). */
export function ehDono(email: string, lista = process.env.FINVIEW_EMAILS_DONO ?? "") {
  const donos = lista
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Boolean(email) && donos.includes(email.trim().toLowerCase());
}
