-- =============================================================================
-- "Hoje" no fuso de Brasília em tudo que decide o que está atrasado (QA de 01/12/2026).
--
-- O banco roda em UTC: entre 21h e meia-noite de Brasília, current_date já é o dia seguinte.
-- Uma conta que vence hoje aparecia como "atrasada" nas views enquanto a tela (que usa
-- hojeEmBrasilia) dizia "vence hoje". Algumas funções já convertiam o fuso; agora todas usam
-- public.hoje_brasilia().
--
-- Recria, mudando só o "hoje": vw_lancamentos, vw_resumo_mensal, vw_compromissos_resumo,
-- saldo_devedor_atual e editar_renda. (Horizontes de geração de 12 meses e a janela da agenda
-- continuam com current_date: algumas horas não mudam o resultado.)
-- =============================================================================

create or replace function public.hoje_brasilia()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;

grant execute on function public.hoje_brasilia() to authenticated, anon, service_role;

-- -----------------------------------------------------------------------------
-- vw_lancamentos
-- -----------------------------------------------------------------------------
drop view public.vw_lancamentos;

create view public.vw_lancamentos
with (security_invoker = true)
as
select
  l.*,
  case
    when l.status = 'pendente' and l.data_vencimento < public.hoje_brasilia() then 'atrasado'
    else l.status::text
  end as situacao
from public.lancamentos l;

revoke all on public.vw_lancamentos from anon;
revoke insert, update, delete, truncate, references, trigger on public.vw_lancamentos from authenticated;

-- -----------------------------------------------------------------------------
-- vw_resumo_mensal
-- -----------------------------------------------------------------------------
drop view public.vw_resumo_mensal;

create view public.vw_resumo_mensal
with (security_invoker = true)
as
select
  user_id,
  date_trunc('month', data_vencimento)::date                                     as mes,
  sum(valor) filter (where status <> 'cancelado')                                as total_previsto,
  coalesce(sum(valor_pago) filter (where status = 'pago'), 0)                    as total_pago,
  coalesce(sum(valor) filter (where status = 'pendente'), 0)                     as total_pendente,
  coalesce(sum(valor) filter (where status = 'pendente' and data_vencimento < public.hoje_brasilia()), 0) as total_atrasado
from public.lancamentos
group by user_id, date_trunc('month', data_vencimento);

revoke all on public.vw_resumo_mensal from anon;
revoke insert, update, delete, truncate, references, trigger on public.vw_resumo_mensal from authenticated;

-- -----------------------------------------------------------------------------
-- saldo_devedor_atual: parcela atrasada conta pelo valor cheio (sem desconto de juros).
-- -----------------------------------------------------------------------------
create or replace function public.saldo_devedor_atual(p_compromisso_id uuid)
returns numeric
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  c      public.compromissos;
  v_i    numeric;
  v_s    numeric := 0;
  v_n    integer := 0;
  v_hoje date := public.hoje_brasilia();
  r      record;
begin
  select * into c from public.compromissos where id = p_compromisso_id;
  if not found or c.status <> 'ativo' then
    return null;
  end if;

  v_i := coalesce(c.taxa_juros_mensal, 0) / 100;

  if c.saldo_informado is not null then
    v_s := c.saldo_informado;
    for r in
      select valor_pago
      from public.lancamentos
      where compromisso_id = c.id and tipo = 'parcela' and status = 'pago'
        and data_pagamento > c.saldo_informado_em
      order by data_pagamento, numero_parcela
    loop
      v_s := v_s * (1 + v_i) - r.valor_pago;
    end loop;
    return round(greatest(v_s, 0), 2);
  end if;

  if c.total_parcelas is null then
    return null;
  end if;

  for r in
    select valor, data_vencimento
    from public.lancamentos
    where compromisso_id = c.id and status = 'pendente'
    order by data_vencimento, numero_parcela
  loop
    if r.data_vencimento < v_hoje or v_i = 0 then
      v_s := v_s + r.valor;
    else
      v_n := v_n + 1;
      v_s := v_s + r.valor / power(1 + v_i, v_n);
    end if;
  end loop;
  return round(v_s, 2);
end;
$$;

-- -----------------------------------------------------------------------------
-- vw_compromissos_resumo (c.* passa a incluir cartao_id e data_cobranca)
-- -----------------------------------------------------------------------------
drop view public.vw_compromissos_resumo;

create view public.vw_compromissos_resumo
with (security_invoker = true)
as
select
  c.*,
  -- parcelas anteriores a primeira_parcela já estavam pagas antes do cadastro
  (c.primeira_parcela - 1)
    + count(l.id) filter (where l.tipo = 'parcela' and l.status = 'pago')       as parcelas_pagas,
  count(l.id) filter (where l.status = 'pendente')                               as parcelas_pendentes,
  count(l.id) filter (where l.status = 'pendente' and l.data_vencimento < public.hoje_brasilia()) as parcelas_atrasadas,
  coalesce(sum(l.valor_pago) filter (where l.status = 'pago'), 0)                as total_pago,
  public.saldo_devedor_atual(c.id)                                               as saldo_devedor,
  min(l.data_vencimento) filter (where l.status = 'pendente')                    as proximo_vencimento
from public.compromissos c
left join public.lancamentos l on l.compromisso_id = c.id
group by c.id;

revoke all on public.vw_compromissos_resumo from anon;
revoke insert, update, delete, truncate, references, trigger on public.vw_compromissos_resumo from authenticated;

-- -----------------------------------------------------------------------------
-- editar_renda: "a partir do mês atual" no mês de Brasília.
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
     and competencia >= date_trunc('month', public.hoje_brasilia())::date;
end;
$$;
