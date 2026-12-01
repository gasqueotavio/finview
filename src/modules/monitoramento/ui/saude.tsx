import { connection } from "next/server";
import { CircleAlert, CircleCheck, Clock } from "lucide-react";
import { getUsuario } from "@/shared/sessao";
import { cn } from "@/shared/utils";
import { obterSaude } from "../dados";
import { ehDono } from "../regras";

const dataHora = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

const NOMES: Record<string, string> = {
  "finview-gerar-recorrentes": "Gerar contas recorrentes",
  "finview-gerar-recebimentos": "Gerar recebimentos da renda",
  "finview-lembretes": "Lembretes de vencimento",
};

/** Saúde do FinView: só para os e-mails de FINVIEW_EMAILS_DONO. Para todo o resto, não renderiza nada. */
export async function SaudeDoSistema() {
  await connection();
  const usuario = await getUsuario();
  if (!ehDono(usuario.email)) return null;

  let saude: Awaited<ReturnType<typeof obterSaude>>;
  try {
    saude = await obterSaude();
  } catch (erro) {
    return (
      <Secao>
        <p className="text-sm text-critico">
          Não foi possível ler o monitoramento: {erro instanceof Error ? erro.message : String(erro)}
        </p>
      </Secao>
    );
  }

  return (
    <Secao>
      {saude.problemas.length === 0 ? (
        <p className="flex items-center gap-2 text-sm">
          <CircleCheck className="size-4 text-sucesso" />
          Tudo funcionando.
        </p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm text-critico">
          {saude.problemas.map((p) => (
            <li key={p} className="flex items-center gap-2">
              <CircleAlert className="size-4 shrink-0" />
              {p}
            </li>
          ))}
        </ul>
      )}

      <ul className="divide-y rounded-lg border bg-card text-[13px]">
        {saude.tarefas.length === 0 && <li className="px-3 py-2.5 text-muted-foreground">Nenhuma tarefa registrada ainda.</li>}
        {saude.tarefas.map((t) => {
          const falhou = t.ultimoStatus === "failed" || t.ultimoStatus === "falha";
          const ok = t.ultimoStatus === "succeeded" || t.ultimoStatus === "ok";
          return (
            <li key={t.tarefa} className="flex flex-col gap-0.5 px-3 py-2.5">
              <span className="flex items-center gap-2 font-medium">
                {falhou ? (
                  <CircleAlert className="size-3.5 text-critico" />
                ) : ok ? (
                  <CircleCheck className="size-3.5 text-sucesso" />
                ) : (
                  <Clock className="size-3.5 text-muted-foreground" />
                )}
                {NOMES[t.tarefa] ?? t.tarefa}
                <span className="text-xs font-normal text-muted-foreground">{t.onde === "banco" ? "pg_cron" : "Vercel"}</span>
              </span>
              <span className="text-xs text-muted-foreground">
                {t.ultimaExecucao ? `Última: ${dataHora.format(new Date(t.ultimaExecucao))}` : "Nunca rodou"}
                {t.falhas7Dias ? ` · ${t.falhas7Dias} ${t.falhas7Dias === 1 ? "falha" : "falhas"} em 7 dias` : ""}
              </span>
              {t.ultimaMensagem && (falhou || t.onde === "vercel") && (
                <span className={cn("text-xs break-words", falhou ? "text-critico" : "text-muted-foreground")}>{t.ultimaMensagem}</span>
              )}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-medium">
          Erros do servidor <span className="font-normal text-muted-foreground">· {saude.errosUltimas24h} nas últimas 24 h</span>
        </p>
        {saude.erros.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nenhum erro nos últimos 30 dias.</p>
        ) : (
          <ul className="divide-y rounded-lg border bg-card text-xs">
            {saude.erros.map((e, i) => (
              <li key={`${e.quando}-${i}`} className="flex flex-col gap-0.5 px-3 py-2">
                <span className="text-muted-foreground">
                  {dataHora.format(new Date(e.quando))} · {e.origem}
                  {e.rota && <span className="font-mono"> {e.rota}</span>}
                  {e.ambiente !== "production" && ` · ${e.ambiente}`}
                  {e.digest && <span className="font-mono"> · {e.digest}</span>}
                </span>
                <span className="font-mono break-words">{e.mensagem}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Secao>
  );
}

function Secao({ children }: { children: React.ReactNode }) {
  return (
    <section id="saude" className="grid gap-4 border-t py-6 md:grid-cols-[180px_minmax(0,1fr)] md:gap-8">
      <div>
        <h2 className="text-sm font-semibold">Saúde do FinView</h2>
        <p className="mt-1 text-[13px] text-muted-foreground">Só você vê. Tarefas agendadas e erros do servidor (30 dias).</p>
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  );
}
