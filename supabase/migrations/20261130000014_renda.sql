-- =============================================================================
-- Renda mensal: o outro lado da conta. Com ela o app responde "quanto sobra?".
--
-- rendas        a regra de uma entrada que se repete todo mês (salário, aluguel
--               recebido, pensão...). Mesmo papel de compromissos para os gastos.
-- recebimentos  cada entrada efetiva: gerada a partir de uma renda (uma por mês,
--               12 meses à frente) ou avulsa (13º, freela, restituição do IR).
--
-- Mesmas convenções do modelo inicial: numeric(14,2), textos cifrados em *_enc,
-- user_id + RLS e FKs compostas (id, user_id).
-- =============================================================================

create table public.rendas (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  descricao_enc   text not null check (descricao_enc like 'v1.%'),
  valor           numeric(14,2) not null check (valor > 0),
  -- comissão, hora extra, freela fixo: o valor do mês é uma estimativa até chegar
  valor_variavel  boolean not null default false,
  -- 29, 30 e 31 caem no último dia dos meses mais curtos
  dia_recebimento integer not null check (dia_recebimento between 1 and 31),
  -- primeiro mês com recebimento (sempre dia 1)
  inicio          date not null check (extract(day from inicio) = 1),
  encerrada_em    date,
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now(),
  unique (id, user_id)
);

create index rendas_user_idx on public.rendas (user_id);

create table public.recebimentos (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- null = recebimento avulso
  renda_id         uuid,
  descricao_enc    text not null check (descricao_enc like 'v1.%'),
  valor            numeric(14,2) not null check (valor > 0),
  valor_estimado   boolean not null default false,
  -- mês a que o recebimento pertence (dia 1); um por mês para cada renda
  competencia      date not null,
  data_prevista    date not null,
  data_recebimento date,
  valor_recebido   numeric(14,2) check (valor_recebido > 0),
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now(),

  foreign key (renda_id, user_id)
    references public.rendas (id, user_id) on delete cascade,
  unique (renda_id, competencia),

  check (competencia = date_trunc('month', data_prevista)::date),
  check ((data_recebimento is null) = (valor_recebido is null))
);

create index recebimentos_user_comp_idx on public.recebimentos (user_id, competencia);
create index recebimentos_renda_idx on public.recebimentos (renda_id);

create trigger rendas_atualizado_em before update on public.rendas
  for each row execute function public.tocar_atualizado_em();
create trigger recebimentos_atualizado_em before update on public.recebimentos
  for each row execute function public.tocar_atualizado_em();

-- -----------------------------------------------------------------------------
-- Row Level Security e privilégios (ver 20261026000007_restringir_privilegios)
-- -----------------------------------------------------------------------------
alter table public.rendas       enable row level security;
alter table public.recebimentos enable row level security;

create policy "dono gerencia suas rendas" on public.rendas
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "dono gerencia seus recebimentos" on public.recebimentos
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.rendas, public.recebimentos from anon;
revoke truncate, references, trigger on public.rendas, public.recebimentos from authenticated;

-- -----------------------------------------------------------------------------
-- dia_no_mes: o dia p_dia do mês de p_mes, limitado ao último dia (31 → 28/02).
-- -----------------------------------------------------------------------------
create or replace function public.dia_no_mes(p_mes date, p_dia integer)
returns date
language sql
immutable
set search_path = ''
as $$
  select (date_trunc('month', p_mes)::date + (least(
    p_dia,
    extract(day from date_trunc('month', p_mes) + interval '1 month - 1 day')::integer
  ) - 1))::date;
$$;

-- -----------------------------------------------------------------------------
-- gerar_recebimentos: materializa os recebimentos de uma renda, do início até
-- p_horizonte (padrão: 12 meses à frente). Idempotente; respeita o RLS.
-- -----------------------------------------------------------------------------
create or replace function public.gerar_recebimentos(
  p_renda_id   uuid,
  p_horizonte  date default null
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r           public.rendas;
  v_inseridos integer;
begin
  select * into r from public.rendas where id = p_renda_id;
  if not found then
    raise exception 'Renda % não encontrada', p_renda_id;
  end if;

  if r.encerrada_em is not null then
    return 0;
  end if;

  insert into public.recebimentos (
    user_id, renda_id, descricao_enc, valor, valor_estimado, competencia, data_prevista
  )
  select
    r.user_id, r.id, r.descricao_enc, r.valor, r.valor_variavel,
    m::date, public.dia_no_mes(m::date, r.dia_recebimento)
  from generate_series(
    r.inicio,
    date_trunc('month', coalesce(p_horizonte, (current_date + interval '12 months')::date)),
    interval '1 month'
  ) as m
  on conflict (renda_id, competencia) do nothing;

  get diagnostics v_inseridos = row_count;
  return v_inseridos;
end;
$$;

-- -----------------------------------------------------------------------------
-- editar_renda: muda a regra e os recebimentos ainda não recebidos a partir do mês
-- atual. Meses passados ficam como estavam (são histórico).
-- -----------------------------------------------------------------------------
create or replace function public.editar_renda(
  p_renda_id       uuid,
  p_descricao_enc  text,
  p_valor          numeric,
  p_valor_variavel boolean,
  p_dia            integer
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.rendas
     set descricao_enc = p_descricao_enc,
         valor = p_valor,
         valor_variavel = p_valor_variavel,
         dia_recebimento = p_dia
   where id = p_renda_id
     and encerrada_em is null;
  if not found then
    raise exception 'Renda % não encontrada ou encerrada', p_renda_id;
  end if;

  update public.recebimentos
     set descricao_enc = p_descricao_enc,
         valor = p_valor,
         valor_estimado = p_valor_variavel,
         data_prevista = public.dia_no_mes(competencia, p_dia)
   where renda_id = p_renda_id
     and data_recebimento is null
     and competencia >= date_trunc('month', current_date)::date;
end;
$$;

-- -----------------------------------------------------------------------------
-- encerrar_renda: a renda acabou (troca de emprego, contrato encerrado).
-- Recebimentos ainda não recebidos com data a partir de p_data deixam de existir;
-- o que já foi recebido continua no histórico.
-- -----------------------------------------------------------------------------
create or replace function public.encerrar_renda(
  p_renda_id uuid,
  p_data     date default current_date
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.rendas
     set encerrada_em = p_data
   where id = p_renda_id
     and encerrada_em is null;
  if not found then
    raise exception 'Renda % não encontrada ou já encerrada', p_renda_id;
  end if;

  delete from public.recebimentos
   where renda_id = p_renda_id
     and data_recebimento is null
     and data_prevista >= p_data;
end;
$$;

-- Atua sobre todos os usuários: só o próprio banco (cron) pode executar.
create or replace function public.gerar_recebimentos_recorrentes()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    uuid;
  v_total integer := 0;
begin
  for v_id in select id from public.rendas where encerrada_em is null loop
    v_total := v_total + public.gerar_recebimentos(v_id);
  end loop;
  return v_total;
end;
$$;

revoke execute on function public.dia_no_mes(date, integer) from public, anon;
revoke execute on function public.gerar_recebimentos(uuid, date) from public, anon;
revoke execute on function public.editar_renda(uuid, text, numeric, boolean, integer) from public, anon;
revoke execute on function public.encerrar_renda(uuid, date) from public, anon;
revoke execute on function public.gerar_recebimentos_recorrentes() from public, anon, authenticated;
grant execute on function public.dia_no_mes(date, integer) to authenticated;
grant execute on function public.gerar_recebimentos(uuid, date) to authenticated;
grant execute on function public.editar_renda(uuid, text, numeric, boolean, integer) to authenticated;
grant execute on function public.encerrar_renda(uuid, date) to authenticated;
