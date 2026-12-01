-- =============================================================================
-- Monitoramento sem serviço externo.
--
-- monitor_execucoes  cada execução das tarefas agendadas da aplicação (o envio diário de
--                    lembretes na Vercel): quando começou, terminou, se deu certo e um resumo
-- monitor_erros      erros do servidor (páginas, ações e rotas), registrados pelo
--                    onRequestError do Next. A mensagem é técnica: os valores e os detalhes
--                    do banco são tirados antes de gravar (ver src/modules/monitoramento).
--
-- As execuções do pg_cron (gerar recorrentes e recebimentos) já ficam em
-- cron.job_run_details; a função que as resume está na migration seguinte, separada
-- porque o PGlite dos testes não tem pg_cron.
--
-- Só o servidor (service_role) lê e grava; os registros duram 30 dias.
-- =============================================================================

create table public.monitor_execucoes (
  id      bigint generated always as identity primary key,
  tarefa  text not null check (length(tarefa) <= 80),
  inicio  timestamptz not null default now(),
  fim     timestamptz,
  ok      boolean,
  detalhe text check (length(detalhe) <= 1000)
);

create index monitor_execucoes_tarefa_idx on public.monitor_execucoes (tarefa, inicio desc);

create table public.monitor_erros (
  id       bigint generated always as identity primary key,
  quando   timestamptz not null default now(),
  -- "pagina", "acao", "rota" ou "proxy" (routeType do Next)
  origem   text not null check (length(origem) <= 20),
  -- Caminho sem a query string (ex.: /compromissos/<id>/editar).
  rota     text check (length(rota) <= 300),
  -- O mesmo código que a tela de erro mostra em produção: liga o relato da pessoa ao registro.
  digest   text check (length(digest) <= 100),
  mensagem text not null check (length(mensagem) <= 1000),
  ambiente text not null default 'production' check (length(ambiente) <= 20)
);

create index monitor_erros_quando_idx on public.monitor_erros (quando desc);

alter table public.monitor_execucoes enable row level security;
alter table public.monitor_erros enable row level security;
revoke all on public.monitor_execucoes, public.monitor_erros from authenticated, anon;
