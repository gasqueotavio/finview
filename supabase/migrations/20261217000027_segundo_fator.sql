-- =============================================================================
-- Verificação em duas etapas (app autenticador, TOTP), opcional por conta.
--
-- O Supabase Auth guarda o fator (auth.mfa_factors) e marca a sessão: aal1 = só senha ou Google,
-- aal2 = também digitou o código. Quem ativou só acessa os dados com aal2, e quem exige isso é o
-- banco: com a senha roubada, chamar a API direto não devolve nada. Para quem não ativou, nada muda.
--
-- Tabela nova com políticas para "authenticated" precisa também da política "exige o segundo
-- fator" (o teste tests/segundo-fator-banco.test.ts confere). A do Storage está na migration 28.
-- =============================================================================

-- As funções daqui leem e apagam fatores com os direitos de quem roda esta migration.
do $$
begin
  if not (has_table_privilege(current_user, 'auth.mfa_factors', 'SELECT')
          and has_table_privilege(current_user, 'auth.mfa_factors', 'DELETE')) then
    raise exception 'Sem permissão em auth.mfa_factors';
  end if;
end;
$$;

-- Esta sessão pode acessar os dados? (Digitou o código, ou a conta não tem segundo fator.)
create or replace function public.segundo_fator_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
      or not exists (
        select 1 from auth.mfa_factors f
        where f.user_id = auth.uid() and f.status = 'verified'
      );
$$;

revoke execute on function public.segundo_fator_ok() from public, anon;
grant execute on function public.segundo_fator_ok() to authenticated;

-- Código de recuperação ---------------------------------------------------------
-- Um por conta, aleatório (80 bits), para quem perder o celular. Só o hash fica aqui.

create table public.codigos_recuperacao (
  user_id   uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  hash      text not null check (hash ~ '^[0-9a-f]{64}$'),
  criado_em timestamptz not null default now()
);

alter table public.codigos_recuperacao enable row level security;
create policy "dono gerencia seu código de recuperação" on public.codigos_recuperacao
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
revoke all on public.codigos_recuperacao from anon;
revoke truncate, references, trigger on public.codigos_recuperacao from authenticated;

-- Desliga a verificação em duas etapas com o código de recuperação. É chamada por quem ainda
-- não passou pelo segundo fator (perdeu o celular), por isso não exige aal2.
create or replace function public.usar_codigo_recuperacao(p_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := auth.uid();
begin
  if v_id is null then
    raise exception 'Sessão inválida';
  end if;

  -- Vale uma vez só.
  delete from public.codigos_recuperacao where user_id = v_id and hash = p_hash;
  if not found then
    return false;
  end if;

  delete from auth.mfa_factors where user_id = v_id;
  return true;
end;
$$;

revoke execute on function public.usar_codigo_recuperacao(text) from public, anon;
grant execute on function public.usar_codigo_recuperacao(text) to authenticated;

-- Exigência nas tabelas -----------------------------------------------------------
-- Política restritiva: soma-se às de "dono" (as duas precisam passar).

do $$
declare
  v_tabela text;
begin
  foreach v_tabela in array array[
    'categorias', 'compromissos', 'lancamentos', 'rendas', 'recebimentos', 'cartoes', 'comprovantes',
    'notificacao_preferencias', 'push_inscricoes', 'agenda_links', 'ia_consentimentos', 'ia_uso',
    'perfis', 'aceites_termos', 'codigos_recuperacao'
  ] loop
    execute format(
      'create policy "exige o segundo fator" on public.%I as restrictive for all to authenticated
         using ((select public.segundo_fator_ok())) with check ((select public.segundo_fator_ok()))',
      v_tabela
    );
  end loop;
end;
$$;

-- Funções security definer contornam o RLS: conferem por conta própria -------------

-- Igual à da migration 10, mais o segundo fator (senão, com a senha roubada, outro aparelho
-- passaria a receber os lembretes com nome e valor das contas).
create or replace function public.registrar_push(
  p_endpoint    text,
  p_p256dh      text,
  p_auth        text,
  p_dispositivo text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := auth.uid();
begin
  if v_id is null then
    raise exception 'Sessão inválida';
  end if;
  if not public.segundo_fator_ok() then
    raise exception 'Falta a verificação em duas etapas';
  end if;

  delete from public.push_inscricoes where endpoint = p_endpoint;
  insert into public.push_inscricoes (user_id, endpoint, p256dh, auth, dispositivo)
  values (v_id, p_endpoint, p_p256dh, p_auth, p_dispositivo);

  insert into public.notificacao_preferencias (user_id) values (v_id)
  on conflict (user_id) do nothing;
end;
$$;

-- Igual à da migration 13, mais o segundo fator.
create or replace function public.consumir_leitura_ia()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_limite constant integer := 10;
  v_id     uuid := auth.uid();
  v_hoje   date := (now() at time zone 'America/Sao_Paulo')::date;
  v_total  integer;
begin
  if v_id is null then
    raise exception 'Sessão inválida';
  end if;
  if not public.segundo_fator_ok() then
    raise exception 'Falta a verificação em duas etapas';
  end if;

  insert into public.ia_uso (user_id, dia, leituras) values (v_id, v_hoje, 1)
  on conflict (user_id, dia) do update
    set leituras = public.ia_uso.leituras + 1
    where public.ia_uso.leituras < c_limite
  returning leituras into v_total;

  -- Sem linha devolvida: o "do update" foi barrado pelo where (limite atingido).
  if v_total is null then
    return -1;
  end if;
  return c_limite - v_total;
end;
$$;

-- Igual à da migration 26 (login recente), mais o segundo fator.
create or replace function public.excluir_minha_conta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    uuid := auth.uid();
  v_amr   jsonb := auth.jwt() -> 'amr';
  v_agora numeric := extract(epoch from now());
begin
  if v_id is null then
    raise exception 'Sessão inválida';
  end if;
  if not public.segundo_fator_ok() then
    raise exception 'Falta a verificação em duas etapas';
  end if;

  -- Folga de 1 minuto para relógios diferentes.
  if not exists (
    select 1
    from jsonb_array_elements(case when jsonb_typeof(v_amr) = 'array' then v_amr else '[]'::jsonb end) as e
    where e ->> 'method' in ('password', 'oauth')
      and case when jsonb_typeof(e -> 'timestamp') = 'number'
               then (e ->> 'timestamp')::numeric between v_agora - 600 and v_agora + 60
               else false end
  ) then
    raise exception 'Confirme sua identidade para excluir a conta';
  end if;

  delete from auth.users where id = v_id;
end;
$$;
