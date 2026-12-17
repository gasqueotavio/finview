import { consultar } from "@/lib/consultar";
import { formatarDataHora, haQuanto } from "@/lib/formato";
import type { Saude as DadosSaude } from "@/lib/tipos";

/** Execução da aplicação sem fim há mais de 1 h: o processo morreu no meio. */
const INTERROMPIDA_APOS_MS = 3_600_000;

export default async function Saude() {
  const saude = await consultar<DadosSaude>("admin_saude");
  const agora = Date.now();

  // A execução mais recente de cada tarefa da aplicação (a lista vem da mais nova para a mais antiga).
  const ultimas = new Map<string, DadosSaude["execucoes"][number]>();
  for (const e of saude.execucoes) if (!ultimas.has(e.tarefa)) ultimas.set(e.tarefa, e);

  return (
    <section>
      <h1>Saúde</h1>

      <h2>Tarefas do banco (pg_cron)</h2>
      <div className="tabela">
        <table>
          <thead>
            <tr>
              <th>Tarefa</th>
              <th>Agenda</th>
              <th>Última execução</th>
              <th>Status</th>
              <th>Falhas (7 dias)</th>
            </tr>
          </thead>
          <tbody>
            {saude.cron.map((t) => (
              <tr key={t.tarefa} className={t.ultimo_status === "failed" || !t.ativa ? "alerta" : undefined}>
                <td>{t.tarefa}</td>
                <td><code>{t.agenda}</code></td>
                <td>{formatarDataHora(t.ultima_execucao)}</td>
                <td title={t.ultima_mensagem ?? undefined}>{!t.ativa ? "desativada" : t.ultimo_status ?? "—"}</td>
                <td>{t.falhas_7_dias}</td>
              </tr>
            ))}
            {saude.cron.length === 0 && (
              <tr>
                <td colSpan={5}>Nenhuma tarefa encontrada.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h2>Tarefas da aplicação (Vercel)</h2>
      <div className="tabela">
        <table>
          <thead>
            <tr>
              <th>Tarefa</th>
              <th>Última execução</th>
              <th>Status</th>
              <th>Resumo</th>
            </tr>
          </thead>
          <tbody>
            {[...ultimas.values()].map((e) => {
              const interrompida = e.ok === null && agora - new Date(e.inicio).getTime() > INTERROMPIDA_APOS_MS;
              const status = e.ok === null ? (interrompida ? "interrompida" : "rodando") : e.ok ? "ok" : "falha";
              return (
                <tr key={e.tarefa} className={status === "falha" || status === "interrompida" ? "alerta" : undefined}>
                  <td>{e.tarefa}</td>
                  <td>{formatarDataHora(e.inicio)} ({haQuanto(e.inicio, agora)})</td>
                  <td>{status}</td>
                  <td>{e.detalhe ?? "—"}</td>
                </tr>
              );
            })}
            {ultimas.size === 0 && (
              <tr>
                <td colSpan={4}>Nenhuma execução nos últimos 30 dias.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h2>Erros do servidor</h2>
      <p className="apoio">Os 50 mais recentes. As mensagens já chegam sem valores nem detalhes do banco.</p>
      <div className="tabela">
        <table>
          <thead>
            <tr>
              <th>Quando</th>
              <th>Origem</th>
              <th>Rota</th>
              <th>Mensagem</th>
              <th>Código</th>
            </tr>
          </thead>
          <tbody>
            {saude.erros.map((e, i) => (
              <tr key={`${e.quando}-${i}`}>
                <td>{formatarDataHora(e.quando)}</td>
                <td>{e.origem}</td>
                <td>{e.rota ?? "—"}</td>
                <td className="mensagem">{e.mensagem}</td>
                <td>{e.digest ? <code>{e.digest}</code> : "—"}</td>
              </tr>
            ))}
            {saude.erros.length === 0 && (
              <tr>
                <td colSpan={5}>Nenhum erro registrado.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
