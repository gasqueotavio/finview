-- =============================================================================
-- Painel de administração (app separado, pasta admin/).
--
-- O painel entra com uma conta normal do FinView e a chave pública: não guarda a chave secreta
-- do Supabase. Quem decide o que ele pode ver e fazer é o banco, nas funções admin_* abaixo:
-- cada uma confere se quem chama está em "administradores" e passou pela verificação em duas
-- etapas (aal2). Sem isso, nada.
--
-- O painel vê só dados operacionais: contas (e-mail, datas, formas de login, duas etapas,
-- bloqueio, sessões), uso da leitura com IA, saúde das tarefas e eventos de segurança. Nunca
-- valores, descrições, categorias ou comprovantes de ninguém.
--
-- Cada ação do painel (desligar duas etapas, bloquear, desbloquear, encerrar sessões, excluir
-- conta) fica registrada em "auditoria_admin", com quem fez, em quem, quando e o motivo.
--
-- "eventos_seguranca" guarda logins, falhas, troca de senha, duas etapas, exportação e exclusão,
-- gravados pelo servidor do app (o auth.audit_log_entries do Supabase está vazio neste projeto).
-- Os eventos duram 180 dias; a auditoria do painel, 2 anos.
-- =============================================================================

-- As funções daqui leem e alteram o Auth com os direitos de quem roda esta migration.
do $$
begin
  if not (has_table_privilege(current_user, 'auth.users', 'SELECT')
          and has_table_privilege(current_user, 'auth.users', 'UPDATE')
          and has_table_privilege(current_user, 'auth.users', 'DELETE')
          and has_table_privilege(current_user, 'auth.sessions', 'SELECT')
          and has_table_privilege(current_user, 'auth.sessions', 'DELETE')
          and has_table_privilege(current_user, 'auth.mfa_factors', 'DELETE')) then
    raise exception 'Sem permissão nas tabelas do Auth';
  end if;
end;
$$;

-- Quem administra ------------------------------------------------------------------
-- Ninguém entra aqui pelo app: o dono inclui pelo SQL do Supabase.

create table public.administradores (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);

alter table public.administradores enable row level security;
revoke all on public.administradores from authenticated, anon;

-- Eventos de segurança ---------------------------------------------------------------

create table public.eventos_seguranca (
  id      bigint generated always as identity primary key,
  -- Sem a conta (apagada, ou e-mail que não existe), o evento fica anônimo.
  user_id uuid references auth.users (id) on delete set null,
  quando  timestamptz not null default now(),
  tipo    text not null check (tipo in (
    'cadastro', 'login', 'login_google', 'login_falhou', 'codigo_falhou', 'codigo_recuperacao_usado',
    'senha_trocada', 'duas_etapas_ativada', 'duas_etapas_desativada', 'dados_exportados', 'conta_excluida'
  ))
);

create index eventos_seguranca_quando_idx on public.eventos_seguranca (quando desc);
create index eventos_seguranca_user_idx on public.eventos_seguranca (user_id, quando desc);

alter table public.eventos_seguranca enable row level security;
revoke all on public.eventos_seguranca from authenticated, anon;

-- Grava um evento (só o servidor do app, com a chave secreta). O e-mail serve para achar a conta
-- numa falha de login; ele mesmo não é guardado.
create or replace function public.registrar_evento_seguranca(p_tipo text, p_user uuid default null, p_email text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := p_user;
begin
  if v_id is null and p_email is not null then
    select u.id into v_id from auth.users u where lower(u.email) = lower(trim(p_email));
  end if;
  insert into public.eventos_seguranca (user_id, tipo) values (v_id, p_tipo);
end;
$$;

revoke execute on function public.registrar_evento_seguranca(text, uuid, text) from public, anon, authenticated;
grant execute on function public.registrar_evento_seguranca(text, uuid, text) to service_role;

-- Auditoria do painel ----------------------------------------------------------------

create table public.auditoria_admin (
  id       bigint generated always as identity primary key,
  quando   timestamptz not null default now(),
  admin_id uuid references auth.users (id) on delete set null,
  acao     text not null check (acao in (
    'desligar_duas_etapas', 'bloquear', 'desbloquear', 'encerrar_sessoes', 'excluir_conta'
  )),
  -- Sem chave estrangeira: a conta pode ter sido excluída. O e-mail não fica aqui: o painel
  -- busca pelo id enquanto a conta existir.
  alvo_id  uuid not null,
  motivo   text not null check (length(motivo) between 3 and 300)
);

create index auditoria_admin_quando_idx on public.auditoria_admin (quando desc);

alter table public.auditoria_admin enable row level security;
revoke all on public.auditoria_admin from authenticated, anon;

-- Apaga o que passou do prazo (chamado pelo cron diário da aplicação).
create or replace function public.limpar_eventos_antigos()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.eventos_seguranca where quando < now() - interval '180 days';
  delete from public.auditoria_admin where quando < now() - interval '2 years';
$$;

revoke execute on function public.limpar_eventos_antigos() from public, anon, authenticated;
grant execute on function public.limpar_eventos_antigos() to service_role;

-- Porta de entrada -------------------------------------------------------------------

-- Para quem chama: é administrador e digitou o código do app autenticador nesta sessão?
create or replace function public.admin_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from public.administradores a where a.user_id = auth.uid());
$$;

revoke execute on function public.admin_ok() from public, anon;
grant execute on function public.admin_ok() to authenticated;

create or replace function public.exigir_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.admin_ok() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
end;
$$;

revoke execute on function public.exigir_admin() from public, anon, authenticated;

-- Leitura ------------------------------------------------------------------------------

create or replace function public.admin_resumo()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();
  return jsonb_build_object(
    'contas',            (select count(*) from auth.users),
    'novas_7_dias',      (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'novas_30_dias',     (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'ativas_7_dias',     (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
    'ativas_30_dias',    (select count(*) from auth.users where last_sign_in_at > now() - interval '30 days'),
    'com_duas_etapas',   (select count(distinct f.user_id) from auth.mfa_factors f where f.status = 'verified'),
    'bloqueadas',        (select count(*) from auth.users where banned_until > now()),
    'boas_vindas_feitas', (select count(*) from public.perfis where onboarding_concluido_em is not null),
    'leituras_ia_hoje',  (select coalesce(sum(leituras), 0) from public.ia_uso where dia = (now() at time zone 'America/Sao_Paulo')::date),
    'leituras_ia_30_dias', (select coalesce(sum(leituras), 0) from public.ia_uso where dia > (now() at time zone 'America/Sao_Paulo')::date - 30),
    'erros_24h',         (select count(*) from public.monitor_erros where quando > now() - interval '24 hours'),
    'logins_falhos_24h', (select count(*) from public.eventos_seguranca where tipo in ('login_falhou', 'codigo_falhou') and quando > now() - interval '24 hours')
  );
end;
$$;

-- Cadastros por dia (horário de Brasília), com os dias sem cadastro.
create or replace function public.admin_cadastros_por_dia(p_dias integer default 30)
returns table (dia date, cadastros integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_dias integer := least(greatest(coalesce(p_dias, 30), 1), 365);
begin
  perform public.exigir_admin();
  return query
    select d::date, (
      select count(*)::integer from auth.users u
      where (u.created_at at time zone 'America/Sao_Paulo')::date = d::date
    )
    from generate_series(v_hoje - (v_dias - 1), v_hoje, interval '1 day') as d
    order by 1;
end;
$$;

create or replace function public.admin_usuarios(p_busca text default null, p_limite integer default 50, p_pagina integer default 0)
returns table (
  id               uuid,
  email            text,
  criado_em        timestamptz,
  ultimo_acesso    timestamptz,
  email_confirmado boolean,
  provedores       text[],
  duas_etapas      boolean,
  bloqueado_ate    timestamptz,
  sessoes_ativas   integer,
  leituras_ia_30_dias integer,
  boas_vindas_feitas boolean,
  administrador    boolean,
  total            integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_busca  text := nullif(trim(coalesce(p_busca, '')), '');
  v_limite integer := least(greatest(coalesce(p_limite, 50), 1), 200);
begin
  perform public.exigir_admin();
  return query
    select
      u.id,
      u.email::text,
      u.created_at,
      u.last_sign_in_at,
      u.email_confirmed_at is not null,
      coalesce(array(select jsonb_array_elements_text(u.raw_app_meta_data -> 'providers')), '{}'),
      exists (select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified'),
      case when u.banned_until > now() then u.banned_until end,
      (select count(*)::integer from auth.sessions s
        where s.user_id = u.id and (s.not_after is null or s.not_after > now())),
      (select coalesce(sum(i.leituras), 0)::integer from public.ia_uso i
        where i.user_id = u.id and i.dia > (now() at time zone 'America/Sao_Paulo')::date - 30),
      exists (select 1 from public.perfis p where p.user_id = u.id and p.onboarding_concluido_em is not null),
      exists (select 1 from public.administradores a where a.user_id = u.id),
      (count(*) over ())::integer
    from auth.users u
    where v_busca is null
       or u.email ilike '%' || replace(replace(replace(v_busca, '\', '\\'), '%', '\%'), '_', '\_') || '%'
       or u.id::text = v_busca
    order by u.created_at desc
    limit v_limite offset greatest(coalesce(p_pagina, 0), 0) * v_limite;
end;
$$;

create or replace function public.admin_eventos(p_user uuid default null, p_tipo text default null, p_limite integer default 100)
returns table (id bigint, quando timestamptz, tipo text, user_id uuid, email text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();
  return query
    select e.id, e.quando, e.tipo, e.user_id, u.email::text
    from public.eventos_seguranca e
    left join auth.users u on u.id = e.user_id
    where (p_user is null or e.user_id = p_user)
      and (p_tipo is null or e.tipo = p_tipo)
    order by e.quando desc
    limit least(greatest(coalesce(p_limite, 100), 1), 500);
end;
$$;

create or replace function public.admin_auditoria(p_limite integer default 100)
returns table (id bigint, quando timestamptz, admin_email text, acao text, alvo_id uuid, alvo_email text, motivo text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.exigir_admin();
  return query
    select a.id, a.quando, u.email::text, a.acao, a.alvo_id, alvo.email::text, a.motivo
    from public.auditoria_admin a
    left join auth.users u on u.id = a.admin_id
    left join auth.users alvo on alvo.id = a.alvo_id
    order by a.quando desc
    limit least(greatest(coalesce(p_limite, 100), 1), 500);
end;
$$;

-- Tarefas agendadas e erros do servidor. As do pg_cron vêm de monitor_tarefas_agendadas()
-- (migration 20); sem pg_cron (testes), a lista do banco vem vazia.
create or replace function public.admin_saude()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cron jsonb := '[]';
begin
  perform public.exigir_admin();
  if to_regprocedure('public.monitor_tarefas_agendadas()') is not null then
    execute 'select coalesce(jsonb_agg(to_jsonb(t)), ''[]'') from public.monitor_tarefas_agendadas() t' into v_cron;
  end if;
  return jsonb_build_object(
    'cron', v_cron,
    'execucoes', (
      select coalesce(jsonb_agg(to_jsonb(e) order by e.inicio desc), '[]')
      from (select tarefa, inicio, fim, ok, detalhe from public.monitor_execucoes order by inicio desc limit 50) e
    ),
    'erros', (
      select coalesce(jsonb_agg(to_jsonb(e) order by e.quando desc), '[]')
      from (select quando, origem, rota, digest, mensagem, ambiente from public.monitor_erros order by quando desc limit 50) e
    )
  );
end;
$$;

-- Ações ----------------------------------------------------------------------------------

-- Confere o pedido, registra na auditoria e devolve o e-mail da conta.
create or replace function public.admin_registrar_acao(p_acao text, p_user uuid, p_motivo text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  perform public.exigir_admin();
  if p_user is null or p_user = auth.uid() then
    raise exception 'Escolha outra conta (a sua você muda pelo próprio FinView)';
  end if;
  if length(trim(coalesce(p_motivo, ''))) < 3 then
    raise exception 'Diga o motivo';
  end if;
  select u.email::text into v_email from auth.users u where u.id = p_user;
  if not found then
    raise exception 'Conta não encontrada';
  end if;
  if exists (select 1 from public.administradores a where a.user_id = p_user) then
    raise exception 'A conta é de um administrador: tire-a da lista antes';
  end if;
  insert into public.auditoria_admin (admin_id, acao, alvo_id, motivo)
  values (auth.uid(), p_acao, p_user, left(trim(p_motivo), 300));
  return v_email;
end;
$$;

revoke execute on function public.admin_registrar_acao(text, uuid, text) from public, anon, authenticated;

-- A pessoa perdeu o celular e o código de recuperação (e provou quem é por outro meio).
create or replace function public.admin_desligar_duas_etapas(p_user uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.admin_registrar_acao('desligar_duas_etapas', p_user, p_motivo);
  delete from auth.mfa_factors where user_id = p_user;
  delete from public.codigos_recuperacao where user_id = p_user;
end;
$$;

-- Sessões: renovar o acesso para de funcionar na hora; o acesso já emitido dura até expirar
-- (1 hora no máximo).
create or replace function public.admin_encerrar_sessoes(p_user uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.admin_registrar_acao('encerrar_sessoes', p_user, p_motivo);
  delete from auth.sessions where user_id = p_user;
end;
$$;

-- Bloqueio: o Supabase Auth recusa login e renovação enquanto banned_until estiver no futuro.
create or replace function public.admin_bloquear(p_user uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.admin_registrar_acao('bloquear', p_user, p_motivo);
  update auth.users set banned_until = 'infinity' where id = p_user;
  delete from auth.sessions where user_id = p_user;
end;
$$;

create or replace function public.admin_desbloquear(p_user uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.admin_registrar_acao('desbloquear', p_user, p_motivo);
  update auth.users set banned_until = null where id = p_user;
end;
$$;

-- Exclusão a pedido da pessoa (LGPD), quando ela não consegue excluir pelo app. Apaga tudo,
-- como "Excluir conta" em Minha conta. Na auditoria fica só o id.
create or replace function public.admin_excluir_conta(p_user uuid, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.admin_registrar_acao('excluir_conta', p_user, p_motivo);
  delete from auth.users where id = p_user;
  insert into public.eventos_seguranca (user_id, tipo) values (null, 'conta_excluida');
end;
$$;

do $$
declare
  v_funcao text;
begin
  foreach v_funcao in array array[
    'public.admin_resumo()', 'public.admin_cadastros_por_dia(integer)', 'public.admin_usuarios(text, integer, integer)',
    'public.admin_eventos(uuid, text, integer)', 'public.admin_auditoria(integer)', 'public.admin_saude()',
    'public.admin_desligar_duas_etapas(uuid, text)', 'public.admin_encerrar_sessoes(uuid, text)',
    'public.admin_bloquear(uuid, text)', 'public.admin_desbloquear(uuid, text)', 'public.admin_excluir_conta(uuid, text)'
  ] loop
    execute format('revoke execute on function %s from public, anon', v_funcao);
    execute format('grant execute on function %s to authenticated', v_funcao);
  end loop;
end;
$$;
