import { CircleAlert, CircleCheck, Clock } from "lucide-react";
import { consultar } from "@/lib/consultar";
import { formatarDataHora, haQuanto } from "@/lib/formato";
import type { Saude as DadosSaude } from "@/lib/tipos";
import { Secao, Tabela, Titulo } from "@/lib/ui";

/** Execução da aplicação sem fim há mais de 1 h: o processo morreu no meio. */
const INTERROMPIDA_APOS_MS = 3_600_000;

// Os mesmos nomes do quadro "Saúde do FinView" em Minha conta.
const NOMES: Record<string, string> = {
  "finview-gerar-recorrentes": "Gerar contas recorrentes",
  "finview-gerar-recebimentos": "Gerar recebimentos da renda",
  "finview-lembretes": "Lembretes de vencimento",
};

function Status({ ok, falhou, texto }: { ok: boolean; falhou: boolean; texto: string }) {
  const Icone = falhou ? CircleAlert : ok ? CircleCheck : Clock;
  return (
    <span className={falhou ? "flex items-center gap-1.5 text-critico" : "flex items-center gap-1.5"}>
      <Icone className={falhou ? "size-3.5" : ok ? "size-3.5 text-sucesso" : "size-3.5 text-muted-foreground"} />
      {texto}
    </span>
  );
}

export default async function Saude() {
  const saude = await consultar<DadosSaude>("admin_saude");
  const agora = Date.now();

  // A execução mais recente de cada tarefa da aplicação (a lista vem da mais nova para a mais antiga).
  const ultimas = new Map<string, DadosSaude["execucoes"][number]>();
  for (const e of saude.execucoes) if (!ultimas.has(e.tarefa)) ultimas.set(e.tarefa, e);

  return (
    <>
      <Titulo subtitulo="Tarefas agendadas e erros do servidor (30 dias).">Saúde</Titulo>

      <Secao titulo="Tarefas do banco" detalhe="pg_cron">
        <Tabela colunas={["Tarefa", "Agenda", "Última execução", "Status", "Falhas (7 dias)"]} vazia={saude.cron.length === 0 && "Nenhuma tarefa encontrada."}>
          {saude.cron.map((t) => {
            const falhou = t.ultimo_status === "failed" || !t.ativa;
            return (
              <tr key={t.tarefa} className={falhou ? "alerta" : undefined}>
                <td className="font-medium">{NOMES[t.tarefa] ?? t.tarefa}</td>
                <td className="dinheiro text-xs">{t.agenda}</td>
                <td className="dinheiro whitespace-nowrap">{formatarDataHora(t.ultima_execucao)}</td>
                <td title={t.ultima_mensagem ?? undefined}>
                  <Status ok={t.ultimo_status === "succeeded"} falhou={falhou} texto={!t.ativa ? "desativada" : (t.ultimo_status ?? "—")} />
                </td>
                <td className="dinheiro">{t.falhas_7_dias}</td>
              </tr>
            );
          })}
        </Tabela>
      </Secao>

      <Secao titulo="Tarefas da aplicação" detalhe="Vercel">
        <Tabela colunas={["Tarefa", "Última execução", "Status", "Resumo"]} vazia={ultimas.size === 0 && "Nenhuma execução nos últimos 30 dias."}>
          {[...ultimas.values()].map((e) => {
            const interrompida = e.ok === null && agora - new Date(e.inicio).getTime() > INTERROMPIDA_APOS_MS;
            const texto = e.ok === null ? (interrompida ? "interrompida" : "rodando") : e.ok ? "ok" : "falha";
            const falhou = texto === "falha" || texto === "interrompida";
            return (
              <tr key={e.tarefa} className={falhou ? "alerta" : undefined}>
                <td className="font-medium">{NOMES[e.tarefa] ?? e.tarefa}</td>
                <td className="whitespace-nowrap">
                  <span className="dinheiro">{formatarDataHora(e.inicio)}</span> <span className="text-muted-foreground">({haQuanto(e.inicio, agora)})</span>
                </td>
                <td>
                  <Status ok={texto === "ok"} falhou={falhou} texto={texto} />
                </td>
                <td className="text-muted-foreground">{e.detalhe ?? "—"}</td>
              </tr>
            );
          })}
        </Tabela>
      </Secao>

      <Secao titulo="Erros do servidor" detalhe="os 50 mais recentes, já sem valores nem detalhes do banco">
        <Tabela colunas={["Quando", "Origem", "Rota", "Mensagem", "Código"]} vazia={saude.erros.length === 0 && "Nenhum erro registrado."}>
          {saude.erros.map((e, i) => (
            <tr key={`${e.quando}-${i}`}>
              <td className="dinheiro whitespace-nowrap">{formatarDataHora(e.quando)}</td>
              <td>{e.origem}</td>
              <td className="dinheiro text-xs">{e.rota ?? "—"}</td>
              <td className="dinheiro max-w-[480px] text-xs break-words">{e.mensagem}</td>
              <td className="dinheiro text-xs">{e.digest ?? "—"}</td>
            </tr>
          ))}
        </Tabela>
      </Secao>
    </>
  );
}
