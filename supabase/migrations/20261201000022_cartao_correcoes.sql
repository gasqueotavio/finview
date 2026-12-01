-- =============================================================================
-- Correções do QA de 01/12/2026 no cartão de crédito.
--
-- 1. Parcelas no cartão seguem o DIA de vencimento do cartão em cada mês. Antes, cada parcela
--    era "primeiro vencimento + n meses": depois de um mês curto (30/04) o dia 31 não voltava
--    (30/05), e a parcela ficava fora da fatura de 31/05, virando uma "fatura" à parte.
-- 2. Corte pela fatura ainda aberta: editar o valor, tirar do cartão ou quitar não mexe em
--    parcela que já está numa fatura fechada (o banco vai cobrar). A aplicação calcula o corte
--    (vencimento da fatura em que cai uma compra feita hoje) e passa em p_a_partir.
-- 3. Quitação de compromisso no cartão entra na fatura aberta (pendente, paga com a fatura).
-- 4. desfazer_pagamento recusa item do cartão: a fatura se desfaz inteira (desfazer_fatura),
--    que agora também volta a quitação lançada na fatura.
-- 5. compromissos.data_cobranca: quando a 1ª cobrança entra no cartão (a data que a pessoa
--    informou). Trocar de cartão recalcula a partir dela, sem empurrar um mês a cada troca.
-- =============================================================================

alter table public.compromissos add column data_cobranca date;

-- -----------------------------------------------------------------------------
-- 1. gerar_lancamentos: no cartão, dia do vencimento do cartão em cada mês.
-- (Mesma função da migration de cartões; muda só a data das parcelas no cartão.)
-- -----------------------------------------------------------------------------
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
  v_dia_cartao integer;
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
        c.valor_variavel or v_ano > v_ano_ini
      );
    end loop;
    return v_inseridos;
  end if;

  v_meses := public.meses_da_frequencia(c.frequencia);
  if c.cartao_id is not null then
    select dia_vencimento into v_dia_cartao from public.cartoes where id = c.cartao_id;
  end if;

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
    case
      -- No cartão: o dia de vencimento do cartão no mês da parcela (31 volta depois de um mês de 30).
      when v_dia_cartao is not null then public.dia_no_mes(
        (date_trunc('month', c.data_vencimento_inicial) + make_interval(months => (n - c.primeira_parcela) * v_meses))::date,
        v_dia_cartao
      )
      -- Fora do cartão: sempre a partir da data inicial, para não acumular desvio de fim de mês.
      else (c.data_vencimento_inicial + make_interval(months => (n - c.primeira_parcela) * v_meses))::date
    end,
    n
  from generate_series(c.primeira_parcela, v_ultima) as n
  on conflict (compromisso_id, numero_parcela) where ano_referencia is null do nothing;

  get diagnostics v_inseridos = row_count;
  return v_inseridos;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. editar_compromisso com corte opcional (p_a_partir). Muda a assinatura: apaga a antiga.
-- -----------------------------------------------------------------------------
drop function public.editar_compromisso(uuid, text, numeric, boolean, uuid, text);

create function public.editar_compromisso(
  p_compromisso_id uuid,
  p_descricao_enc  text,
  p_valor_parcela  numeric,
  p_valor_variavel boolean,
  p_categoria_id   uuid default null,
  p_observacao_enc text default null,
  -- No cartão: vencimento da fatura ainda aberta. Parcelas antes dele (fatura fechada) não mudam.
  p_a_partir       date default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c       public.compromissos;
  v_corte date := coalesce(p_a_partir, (now() at time zone 'America/Sao_Paulo')::date);
begin
  -- RLS: só encontra compromissos do próprio usuário
  select * into c from public.compromissos where id = p_compromisso_id for update;
  if not found then
    raise exception 'Compromisso não encontrado';
  end if;

  update public.compromissos
     set descricao_enc  = p_descricao_enc,
         categoria_id   = p_categoria_id,
         observacao_enc = p_observacao_enc,
         valor_variavel = p_valor_variavel,
         valor_parcela  = case when c.tipo = 'anual' then c.valor_parcela else p_valor_parcela end
   where id = c.id;

  update public.lancamentos
     set descricao_enc = p_descricao_enc,
         categoria_id  = p_categoria_id
   where compromisso_id = c.id;

  if c.tipo <> 'anual' then
    -- Em dois passos: o gatilho confirmar_valor_estimado desmarca a estimativa quando o
    -- valor muda; o segundo update define a marcação desejada sem mexer no valor.
    update public.lancamentos
       set valor = p_valor_parcela
     where compromisso_id = c.id
       and status = 'pendente'
       and data_vencimento >= v_corte
       and valor <> p_valor_parcela;

    update public.lancamentos
       set valor_estimado = p_valor_variavel
     where compromisso_id = c.id
       and status = 'pendente'
       and data_vencimento >= v_corte;
  end if;
end;
$$;

revoke execute on function public.editar_compromisso(uuid, text, numeric, boolean, uuid, text, date) from public, anon;
grant execute on function public.editar_compromisso(uuid, text, numeric, boolean, uuid, text, date) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. definir_cartao_compromisso com corte (p_a_partir) e datas pelo dia do cartão.
-- p_novo_inicio: vencimento da parcela "primeira_parcela" no destino (fatura do cartão novo,
-- ou a data da cobrança ao sair do cartão). Null mantém as datas.
-- -----------------------------------------------------------------------------
drop function public.definir_cartao_compromisso(uuid, uuid, date);

create function public.definir_cartao_compromisso(
  p_compromisso_id uuid,
  p_cartao_id      uuid,
  p_novo_inicio    date default null,
  p_a_partir       date default null
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c            public.compromissos;
  v_meses      integer;
  v_corte      date := coalesce(p_a_partir, (now() at time zone 'America/Sao_Paulo')::date);
  v_dia_cartao integer;
  v_n          integer;
begin
  -- RLS: só encontra compromissos do próprio usuário
  select * into c from public.compromissos where id = p_compromisso_id for update;
  if not found then
    raise exception 'Compromisso não encontrado';
  end if;
  if c.status <> 'ativo' then
    raise exception 'Só compromisso ativo muda de forma de pagamento';
  end if;
  if c.tipo = 'anual' then
    raise exception 'Conta anual não muda de forma de pagamento por aqui';
  end if;
  if p_cartao_id is not null and p_novo_inicio is null then
    raise exception 'Informe o primeiro vencimento na fatura do cartão';
  end if;

  v_meses := public.meses_da_frequencia(c.frequencia);
  if p_cartao_id is not null then
    select dia_vencimento into v_dia_cartao from public.cartoes where id = p_cartao_id;
  end if;

  -- A FK (cartao_id, user_id) barra cartão de outra pessoa.
  update public.compromissos
     set cartao_id = p_cartao_id,
         data_vencimento_inicial = coalesce(p_novo_inicio, data_vencimento_inicial)
   where id = c.id;

  update public.lancamentos
     set cartao_id = p_cartao_id,
         data_vencimento = case
           when p_novo_inicio is null then data_vencimento
           when v_dia_cartao is not null then public.dia_no_mes(
             (date_trunc('month', p_novo_inicio) + make_interval(months => (numero_parcela - c.primeira_parcela) * v_meses))::date,
             v_dia_cartao
           )
           else (p_novo_inicio + make_interval(months => (numero_parcela - c.primeira_parcela) * v_meses))::date
         end
   where compromisso_id = c.id
     and tipo = 'parcela'
     and status = 'pendente'
     and data_vencimento >= v_corte;

  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke execute on function public.definir_cartao_compromisso(uuid, uuid, date, date) from public, anon;
grant execute on function public.definir_cartao_compromisso(uuid, uuid, date, date) to authenticated;

-- -----------------------------------------------------------------------------
-- 3. quitar_compromisso: no cartão, a quitação entra na fatura aberta (pendente) e só as
-- parcelas de faturas ainda abertas são canceladas. Fora do cartão, igual a antes.
-- -----------------------------------------------------------------------------
drop function public.quitar_compromisso(uuid, date, numeric, text);

create function public.quitar_compromisso(
  p_compromisso_id     uuid,
  p_data               date,
  p_valor              numeric,
  p_descricao_enc      text,
  -- No cartão: vencimento da fatura em que a quitação cai (a fatura ainda aberta).
  p_vencimento_cartao  date default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c         public.compromissos;
  v_lanc_id uuid;
  v_cartao  boolean;
begin
  select * into c from public.compromissos where id = p_compromisso_id for update;
  if not found then
    raise exception 'Compromisso % não encontrado', p_compromisso_id;
  end if;
  if c.status <> 'ativo' then
    raise exception 'Compromisso não está ativo (status: %)', c.status;
  end if;

  v_cartao := c.cartao_id is not null and p_vencimento_cartao is not null;

  update public.lancamentos
     set status = 'cancelado'
   where compromisso_id = c.id
     and status = 'pendente'
     -- No cartão, parcela de fatura já fechada continua: o banco vai cobrar.
     and (not v_cartao or data_vencimento >= p_vencimento_cartao);

  if v_cartao then
    insert into public.lancamentos (
      user_id, tipo, compromisso_id, categoria_id, cartao_id, descricao_enc, valor, data_vencimento
    )
    values (
      c.user_id, 'quitacao', c.id, c.categoria_id, c.cartao_id, p_descricao_enc, p_valor, p_vencimento_cartao
    )
    returning id into v_lanc_id;
  else
    insert into public.lancamentos (
      user_id, tipo, compromisso_id, categoria_id, descricao_enc,
      valor, data_vencimento, status, data_pagamento, valor_pago
    )
    values (
      c.user_id, 'quitacao', c.id, c.categoria_id, p_descricao_enc,
      p_valor, p_data, 'pago', p_data, p_valor
    )
    returning id into v_lanc_id;
  end if;

  update public.compromissos
     set status = 'quitado', encerrado_em = p_data
   where id = c.id;

  return v_lanc_id;
end;
$$;

revoke execute on function public.quitar_compromisso(uuid, date, numeric, text, date) from public, anon;
grant execute on function public.quitar_compromisso(uuid, date, numeric, text, date) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. desfazer_pagamento: item do cartão se desfaz com a fatura inteira.
-- -----------------------------------------------------------------------------
create or replace function public.desfazer_pagamento(p_lancamento_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if exists (select 1 from public.lancamentos where id = p_lancamento_id and cartao_id is not null) then
    raise exception 'Item do cartão: desfaça o pagamento da fatura inteira';
  end if;

  update public.lancamentos
     set status = 'pendente', valor_pago = null, data_pagamento = null
   where id = p_lancamento_id
     and status = 'pago'
     and tipo <> 'quitacao';

  if not found then
    raise exception 'Lançamento não encontrado, não está pago ou é uma quitação';
  end if;
end;
$$;

-- desfazer_fatura: também volta a quitação lançada na fatura (paga com ela).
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
     and status = 'pago';

  if not found then
    raise exception 'Fatura não encontrada ou não está paga';
  end if;
end;
$$;
