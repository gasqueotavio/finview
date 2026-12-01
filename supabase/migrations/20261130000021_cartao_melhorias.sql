-- =============================================================================
-- Cartão de crédito: o que ficou para depois da primeira versão.
--
-- 1. Estorno: a fatura pode vir MENOR que a soma dos gastos (estorno, desconto, cashback).
--    A diferença vira um item de ajuste negativo ("crédito na fatura"). Só o ajuste pode
--    ter valor negativo; todo o resto continua maior que zero.
-- 2. Lembretes e agenda por fatura: as funções passam a dizer de que cartão é cada conta,
--    para o app juntar os gastos de uma fatura num aviso e num evento só.
-- 3. Pôr no cartão (ou tirar dele) um compromisso já cadastrado.
-- =============================================================================

-- 1. Estorno ------------------------------------------------------------------

alter table public.lancamentos drop constraint lancamentos_valor_check;
alter table public.lancamentos drop constraint lancamentos_valor_pago_check;
alter table public.lancamentos
  add constraint lancamentos_valor_check check (valor > 0 or (ajuste_fatura and valor <> 0)),
  add constraint lancamentos_valor_pago_check check (valor_pago >= 0 or ajuste_fatura);

-- Mesma função da migration de cartões; muda só o tratamento da diferença.
-- p_descricao_credito_enc: descrição do ajuste quando ele é negativo (crédito).
drop function public.pagar_fatura(uuid, date, date, numeric, text);

create function public.pagar_fatura(
  p_cartao_id               uuid,
  p_vencimento              date,
  p_data                    date,
  p_valor_pago              numeric default null,
  p_descricao_ajuste_enc    text default null,
  p_descricao_credito_enc   text default null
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
  v_descricao text;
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
    if p_valor_pago <= 0 then
      raise exception 'O valor pago deve ser maior que zero' using errcode = 'P0001';
    end if;
    v_ajuste := p_valor_pago - v_soma;
  end if;

  if v_ajuste <> 0 then
    v_descricao := case when v_ajuste > 0 then p_descricao_ajuste_enc else p_descricao_credito_enc end;
    if v_descricao is null then
      raise exception 'Descrição do ajuste obrigatória';
    end if;
    insert into public.lancamentos (
      tipo, cartao_id, descricao_enc, valor, data_vencimento,
      status, data_pagamento, valor_pago, ajuste_fatura
    ) values (
      'avulso', p_cartao_id, v_descricao, v_ajuste, p_vencimento,
      'pago', p_data, v_ajuste, true
    );
  end if;

  update public.lancamentos
     set status = 'pago', valor_pago = valor, data_pagamento = p_data
   where cartao_id = p_cartao_id and data_vencimento = p_vencimento and status = 'pendente';

  return v_ajuste;
end;
$$;

revoke execute on function public.pagar_fatura(uuid, date, date, numeric, text, text) from public, anon;
grant execute on function public.pagar_fatura(uuid, date, date, numeric, text, text) to authenticated;

-- 2. Lembretes e agenda por fatura ---------------------------------------------
-- O tipo de retorno muda: é preciso apagar e criar de novo (e refazer as permissões).

drop function public.notificacoes_do_dia(date);

create function public.notificacoes_do_dia(p_hoje date)
returns table (
  user_id          uuid,
  lancamento_id    uuid,
  descricao_enc    text,
  valor            numeric,
  valor_estimado   boolean,
  data_vencimento  date,
  tipo             text,
  mostrar_detalhes boolean,
  cartao_id        uuid,
  cartao_nome_enc  text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with candidatos as (
    select
      l.user_id, l.id, l.descricao_enc, l.valor, l.valor_estimado, l.data_vencimento,
      case
        when l.data_vencimento = p_hoje     then 'no_dia'
        when l.data_vencimento = p_hoje + 1 then 'um_dia'
        when l.data_vencimento = p_hoje + 3 then 'tres_dias'
        else 'atrasada'
      end as tipo,
      p.no_dia, p.um_dia_antes, p.tres_dias_antes, p.atrasadas, p.mostrar_detalhes,
      l.cartao_id, k.nome_enc as cartao_nome_enc
    from public.lancamentos l
    join public.notificacao_preferencias p on p.user_id = l.user_id
    left join public.cartoes k on k.id = l.cartao_id
    where l.status = 'pendente'
      and (l.data_vencimento in (p_hoje, p_hoje + 1, p_hoje + 3)
           or l.data_vencimento between p_hoje - 3 and p_hoje - 1)
      and exists (select 1 from public.push_inscricoes s where s.user_id = l.user_id)
  )
  select c.user_id, c.id, c.descricao_enc, c.valor, c.valor_estimado, c.data_vencimento, c.tipo, c.mostrar_detalhes,
         c.cartao_id, c.cartao_nome_enc
  from candidatos c
  where case c.tipo
          when 'no_dia'    then c.no_dia
          when 'um_dia'    then c.um_dia_antes
          when 'tres_dias' then c.tres_dias_antes
          else c.atrasadas
        end
    and not exists (
      select 1 from public.notificacoes_enviadas e
      where e.lancamento_id = c.id and e.tipo = c.tipo and e.dia = p_hoje
    )
  order by c.user_id, c.data_vencimento;
$$;

revoke execute on function public.notificacoes_do_dia(date) from public, anon, authenticated;
grant execute on function public.notificacoes_do_dia(date) to service_role;

drop function public.feed_agenda(text);

create function public.feed_agenda(p_token_hash text)
returns table (
  user_id         uuid,
  lancamento_id   uuid,
  descricao_enc   text,
  valor           numeric,
  valor_estimado  boolean,
  valor_pago      numeric,
  data_vencimento date,
  status          public.status_lancamento,
  cartao_id       uuid,
  cartao_nome_enc text
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.user_id, l.id, l.descricao_enc, l.valor, l.valor_estimado, l.valor_pago, l.data_vencimento, l.status,
         l.cartao_id, k.nome_enc
  from public.agenda_links a
  join public.lancamentos l on l.user_id = a.user_id
  left join public.cartoes k on k.id = l.cartao_id
  where a.token_hash = p_token_hash
    and l.status <> 'cancelado'
    and l.data_vencimento between current_date - 90 and current_date + 400
  order by l.data_vencimento;
$$;

revoke execute on function public.feed_agenda(text) from public;
grant execute on function public.feed_agenda(text) to anon, authenticated;

-- 3. Cartão num compromisso já cadastrado ---------------------------------------
-- p_cartao_id null tira do cartão (as datas ficam como estão).
-- p_novo_inicio: vencimento da parcela "primeira_parcela" na fatura do cartão novo (calculado
-- pelo app, que conhece a regra de fechamento). As parcelas pendentes daqui em diante passam
-- para o cartão e para as faturas certas; pagas e atrasadas ficam como estão.
create or replace function public.definir_cartao_compromisso(
  p_compromisso_id uuid,
  p_cartao_id      uuid,
  p_novo_inicio    date default null
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c       public.compromissos;
  v_meses integer;
  v_hoje  date := (now() at time zone 'America/Sao_Paulo')::date;
  v_n     integer;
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
    -- O ciclo anual tem datas próprias por ano (replanejar_ano); fica para outra vez.
    raise exception 'Conta anual não muda de forma de pagamento por aqui';
  end if;
  if p_cartao_id is not null and p_novo_inicio is null then
    raise exception 'Informe o primeiro vencimento na fatura do cartão';
  end if;

  v_meses := public.meses_da_frequencia(c.frequencia);

  -- A FK (cartao_id, user_id) barra cartão de outra pessoa.
  update public.compromissos
     set cartao_id = p_cartao_id,
         data_vencimento_inicial = coalesce(p_novo_inicio, data_vencimento_inicial)
   where id = c.id;

  update public.lancamentos
     set cartao_id = p_cartao_id,
         data_vencimento = case
           when p_novo_inicio is null then data_vencimento
           else (p_novo_inicio + make_interval(months => (numero_parcela - c.primeira_parcela) * v_meses))::date
         end
   where compromisso_id = c.id
     and tipo = 'parcela'
     and status = 'pendente'
     and data_vencimento >= v_hoje;

  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke execute on function public.definir_cartao_compromisso(uuid, uuid, date) from public, anon;
grant execute on function public.definir_cartao_compromisso(uuid, uuid, date) to authenticated;
