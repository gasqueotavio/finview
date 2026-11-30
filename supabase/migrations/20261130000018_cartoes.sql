-- =============================================================================
-- Cartão de crédito.
--
-- cartoes                    apelido (cifrado), dia de fechamento e de vencimento
-- lancamentos.cartao_id      o gasto foi no cartão: entra na fatura em vez de virar conta própria
-- lancamentos.data_compra    quando a compra foi feita; data_vencimento passa a ser o vencimento
--                            da fatura em que ela cai (calculado pela aplicação)
-- lancamentos.ajuste_fatura  diferença entre o valor pago da fatura e a soma dos itens
--                            (juros, anuidade, compras não cadastradas)
-- compromissos.cartao_id     parcelamento ou assinatura no cartão: cada parcela cai numa fatura
--
-- A fatura não é uma tabela: é o conjunto de lançamentos de um cartão com o mesmo vencimento.
-- Assim o dinheiro aparece uma vez só (no mês em que a fatura vence) e os itens continuam
-- com a própria categoria.
-- =============================================================================

create table public.cartoes (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome_enc       text not null check (nome_enc like 'v1.%'),
  dia_fechamento smallint not null check (dia_fechamento between 1 and 31),
  dia_vencimento smallint not null check (dia_vencimento between 1 and 31),
  cor            text not null default '#64748b' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  arquivado      boolean not null default false,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now(),
  unique (id, user_id),
  check (dia_fechamento <> dia_vencimento)
);

create index cartoes_user_idx on public.cartoes (user_id);

create trigger cartoes_atualizado_em before update on public.cartoes
  for each row execute function public.tocar_atualizado_em();

alter table public.cartoes enable row level security;

create policy "dono gerencia seus cartoes" on public.cartoes
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke truncate, references, trigger on public.cartoes from authenticated;
revoke all on public.cartoes from anon;

-- Sem "on delete": um cartão com lançamentos não pode ser excluído (arquive). Na exclusão
-- da conta, cartões e lançamentos saem juntos na mesma cascata, e a checagem passa.
alter table public.lancamentos
  add column cartao_id     uuid,
  add column data_compra   date,
  add column ajuste_fatura boolean not null default false,
  add constraint lancamentos_cartao_fkey
    foreign key (cartao_id, user_id) references public.cartoes (id, user_id),
  add constraint lancamentos_compra_no_cartao check (data_compra is null or cartao_id is not null),
  add constraint lancamentos_ajuste_no_cartao check (not ajuste_fatura or (cartao_id is not null and tipo = 'avulso'));

create index lancamentos_cartao_venc_idx on public.lancamentos (cartao_id, data_vencimento) where cartao_id is not null;

alter table public.compromissos
  add column cartao_id uuid,
  add constraint compromissos_cartao_fkey
    foreign key (cartao_id, user_id) references public.cartoes (id, user_id);

-- A view usa l.*: recriar para incluir as colunas novas.
drop view public.vw_lancamentos;

create view public.vw_lancamentos
with (security_invoker = true)
as
select
  l.*,
  case
    when l.status = 'pendente' and l.data_vencimento < current_date then 'atrasado'
    else l.status::text
  end as situacao
from public.lancamentos l;

revoke all on public.vw_lancamentos from anon;
revoke insert, update, delete, truncate, references, trigger on public.vw_lancamentos from authenticated;

-- -----------------------------------------------------------------------------
-- As parcelas herdam o cartão do compromisso. Mesmas funções da migration de contas
-- anuais, só com cartao_id a mais.
-- -----------------------------------------------------------------------------
create or replace function public.inserir_parcelas_do_ano(
  p_compromisso_id uuid,
  p_ano            integer,
  p_primeiro       date,
  p_parcelas       integer,
  p_valor_total    numeric,
  p_estimado       boolean
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_inseridos integer;
begin
  insert into public.lancamentos (
    user_id, tipo, compromisso_id, categoria_id, cartao_id, descricao_enc,
    valor, valor_estimado, data_vencimento, numero_parcela, ano_referencia
  )
  select
    c.user_id, 'parcela', c.id, c.categoria_id, c.cartao_id, c.descricao_enc,
    public.valor_da_parcela(p_valor_total, p_parcelas, j), p_estimado,
    (p_primeiro + make_interval(months => j - 1))::date, j, p_ano
  from public.compromissos c
  cross join generate_series(1, p_parcelas) as j
  where c.id = p_compromisso_id
  on conflict (compromisso_id, ano_referencia, numero_parcela) where ano_referencia is not null do nothing;

  get diagnostics v_inseridos = row_count;
  return v_inseridos;
end;
$$;

create or replace function public.gerar_lancamentos(
  p_compromisso_id uuid,
  p_horizonte date default null
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c            public.compromissos;
  v_meses      integer;
  v_horizonte  date;
  v_decorridos interval;
  v_ultima     integer;
  v_inseridos  integer;
  v_ano_ini    integer;
  v_ano        integer;
  v_primeiro   date;
begin
  select * into c from public.compromissos where id = p_compromisso_id;
  if not found then
    raise exception 'Compromisso % não encontrado', p_compromisso_id;
  end if;

  if c.status <> 'ativo' then
    return 0;
  end if;

  v_horizonte := coalesce(p_horizonte, (current_date + interval '12 months')::date);

  -- Contas anuais: um ciclo por ano, até o horizonte. Ano já gerado não é tocado
  -- (pode ter sido replanejado para cota única ou outro número de parcelas).
  if c.tipo = 'anual' then
    v_inseridos := 0;
    v_ano_ini := extract(year from c.data_vencimento_inicial)::integer;
    for v_ano in v_ano_ini .. extract(year from v_horizonte)::integer loop
      v_primeiro := (c.data_vencimento_inicial + make_interval(years => v_ano - v_ano_ini))::date;
      exit when v_primeiro > v_horizonte;
      continue when exists (
        select 1 from public.lancamentos where compromisso_id = c.id and ano_referencia = v_ano
      );
      v_inseridos := v_inseridos + public.inserir_parcelas_do_ano(
        c.id, v_ano, v_primeiro, c.parcelas_por_ano, c.valor_anual,
        -- o valor do próprio ano informado pode ser exato; os seguintes são sempre estimativa
        c.valor_variavel or v_ano > v_ano_ini
      );
    end loop;
    return v_inseridos;
  end if;

  v_meses := public.meses_da_frequencia(c.frequencia);

  if c.total_parcelas is not null then
    v_ultima := c.total_parcelas;
  else
    v_decorridos := age(v_horizonte, c.data_vencimento_inicial);
    v_ultima := c.primeira_parcela
      + floor((extract(year from v_decorridos) * 12 + extract(month from v_decorridos)) / v_meses)::integer;
  end if;

  insert into public.lancamentos (
    user_id, tipo, compromisso_id, categoria_id, cartao_id, descricao_enc,
    valor, valor_estimado, data_vencimento, numero_parcela
  )
  select
    c.user_id, 'parcela', c.id, c.categoria_id, c.cartao_id, c.descricao_enc,
    c.valor_parcela, c.valor_variavel,
    -- calculado sempre a partir da data inicial para não acumular desvio de fim de mês
    -- (no cartão, a data inicial é o vencimento de uma fatura: todas caem em faturas)
    (c.data_vencimento_inicial + make_interval(months => (n - c.primeira_parcela) * v_meses))::date,
    n
  from generate_series(c.primeira_parcela, v_ultima) as n
  on conflict (compromisso_id, numero_parcela) where ano_referencia is null do nothing;

  get diagnostics v_inseridos = row_count;
  return v_inseridos;
end;
$$;

-- -----------------------------------------------------------------------------
-- pagar_fatura: paga de uma vez tudo o que está pendente na fatura (cartão + vencimento).
-- p_valor_pago: quanto saiu da conta agora. Se for maior que a soma dos itens pendentes,
-- a diferença vira um item "ajuste" (juros, anuidade, compras não cadastradas), já pago.
-- Devolve o valor do ajuste (0 se não houve).
-- -----------------------------------------------------------------------------
create or replace function public.pagar_fatura(
  p_cartao_id            uuid,
  p_vencimento           date,
  p_data                 date,
  p_valor_pago           numeric default null,
  p_descricao_ajuste_enc text default null
)
returns numeric
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_soma      numeric;
  v_pendentes integer;
  v_ajuste    numeric := 0;
begin
  -- RLS: só enxerga os lançamentos do próprio usuário. Trava para dois pagamentos simultâneos.
  perform 1 from public.cartoes where id = p_cartao_id for update;
  if not found then
    raise exception 'Cartão não encontrado';
  end if;

  select coalesce(sum(valor), 0), count(*) into v_soma, v_pendentes
    from public.lancamentos
   where cartao_id = p_cartao_id and data_vencimento = p_vencimento and status = 'pendente';

  if v_pendentes = 0 then
    raise exception 'Nada a pagar nesta fatura' using errcode = 'P0001';
  end if;

  if p_valor_pago is not null then
    v_ajuste := p_valor_pago - v_soma;
    if v_ajuste < 0 then
      raise exception 'Valor pago menor que a soma dos itens' using errcode = 'P0001';
    end if;
  end if;

  if v_ajuste > 0 then
    if p_descricao_ajuste_enc is null then
      raise exception 'Descrição do ajuste obrigatória';
    end if;
    insert into public.lancamentos (
      tipo, cartao_id, descricao_enc, valor, data_vencimento,
      status, data_pagamento, valor_pago, ajuste_fatura
    ) values (
      'avulso', p_cartao_id, p_descricao_ajuste_enc, v_ajuste, p_vencimento,
      'pago', p_data, v_ajuste, true
    );
  end if;

  update public.lancamentos
     set status = 'pago', valor_pago = valor, data_pagamento = p_data
   where cartao_id = p_cartao_id and data_vencimento = p_vencimento and status = 'pendente';

  return v_ajuste;
end;
$$;

-- Desfaz o pagamento da fatura: os itens voltam a pendente e o ajuste some.
create or replace function public.desfazer_fatura(p_cartao_id uuid, p_vencimento date)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.lancamentos
   where cartao_id = p_cartao_id and data_vencimento = p_vencimento and ajuste_fatura;

  update public.lancamentos
     set status = 'pendente', valor_pago = null, data_pagamento = null
   where cartao_id = p_cartao_id and data_vencimento = p_vencimento
     and status = 'pago' and tipo <> 'quitacao';

  if not found then
    raise exception 'Fatura não encontrada ou não está paga';
  end if;
end;
$$;

revoke execute on function public.pagar_fatura(uuid, date, date, numeric, text) from public, anon;
revoke execute on function public.desfazer_fatura(uuid, date) from public, anon;
grant execute on function public.pagar_fatura(uuid, date, date, numeric, text) to authenticated;
grant execute on function public.desfazer_fatura(uuid, date) to authenticated;

-- -----------------------------------------------------------------------------
-- Gasto no cartão não se paga sozinho: só junto com a fatura (pagar_fatura).
-- Mesma função da migration de pagamentos, com "cartao_id is null" a mais.
-- -----------------------------------------------------------------------------
create or replace function public.pagar_lancamento(
  p_lancamento_id uuid,
  p_valor_pago    numeric,
  p_data          date
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_valor_pago <= 0 then
    raise exception 'O valor pago deve ser maior que zero';
  end if;

  update public.lancamentos
     set status = 'pago',
         valor_pago = p_valor_pago,
         data_pagamento = p_data,
         valor = case when valor_estimado then p_valor_pago else valor end
   where id = p_lancamento_id
     and status = 'pendente'
     and cartao_id is null;

  if not found then
    raise exception 'Lançamento não encontrado, não está pendente ou é do cartão (pague a fatura)';
  end if;
end;
$$;
