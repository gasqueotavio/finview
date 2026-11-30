-- =============================================================================
-- Resumo das tarefas do pg_cron para o monitoramento: última execução, se deu certo e
-- quantas falharam nos últimos 7 dias. Lê o schema cron, que o usuário logado não acessa:
-- security definer, e só o servidor (service_role) pode chamar.
--
-- Fica numa migration com "cron" no nome porque o PGlite dos testes não tem pg_cron.
-- =============================================================================

create or replace function public.monitor_tarefas_agendadas()
returns table (
  tarefa          text,
  agenda          text,
  ativa           boolean,
  ultima_execucao timestamptz,
  ultimo_status   text,
  ultima_mensagem text,
  falhas_7_dias   integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    j.jobname::text,
    j.schedule::text,
    j.active,
    u.start_time,
    u.status::text,
    left(u.return_message, 300),
    (select count(*)::integer from cron.job_run_details d
      where d.jobid = j.jobid and d.status = 'failed' and d.start_time > now() - interval '7 days')
  from cron.job j
  left join lateral (
    select d.start_time, d.status, d.return_message
      from cron.job_run_details d
     where d.jobid = j.jobid
     order by d.start_time desc
     limit 1
  ) u on true
  where j.jobname like 'finview-%'
  order by j.jobname;
$$;

revoke execute on function public.monitor_tarefas_agendadas() from public, anon, authenticated;
grant execute on function public.monitor_tarefas_agendadas() to service_role;
