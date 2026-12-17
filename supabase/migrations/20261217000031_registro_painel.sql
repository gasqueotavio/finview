-- =============================================================================
-- Entradas no painel de administração no registro de segurança.
--
-- O painel não tem a chave secreta, então não pode usar registrar_evento_seguranca. Esta
-- função deixa a própria sessão registrar eventos do painel, só sobre a própria conta e só
-- destes três tipos:
--   painel_entrou        entrou no painel (só vale para administrador com o segundo fator);
--   painel_codigo_falhou errou o código do app autenticador no painel;
--   painel_recusado      conta sem duas etapas ou que não é administradora tentou entrar.
--
-- Exceção à regra do segundo_fator_ok(): o código errado e a recusa acontecem antes do
-- segundo fator (aal1), que é justamente o que se quer registrar. A função não lê nada e
-- só grava eventos da própria conta, com limite de 20 a cada 10 minutos.
-- =============================================================================

alter table public.eventos_seguranca drop constraint eventos_seguranca_tipo_check;
alter table public.eventos_seguranca add constraint eventos_seguranca_tipo_check check (tipo in (
  'cadastro', 'login', 'login_google', 'login_falhou', 'codigo_falhou', 'codigo_recuperacao_usado',
  'senha_trocada', 'duas_etapas_ativada', 'duas_etapas_desativada', 'dados_exportados', 'conta_excluida',
  'painel_entrou', 'painel_codigo_falhou', 'painel_recusado'
));

create or replace function public.registrar_evento_painel(p_tipo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Sem sessão' using errcode = '42501';
  end if;
  if p_tipo is null or p_tipo not in ('painel_entrou', 'painel_codigo_falhou', 'painel_recusado') then
    raise exception 'Tipo de evento inválido' using errcode = '22023';
  end if;
  -- "Entrou" não pode ser forjado: só quem passou pelo segundo fator e é administrador.
  if p_tipo = 'painel_entrou' and not public.admin_ok() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  -- Contra quem tente encher o registro: passado o limite, ignora sem erro.
  if (
    select count(*) from public.eventos_seguranca
    where user_id = v_user
      and tipo in ('painel_entrou', 'painel_codigo_falhou', 'painel_recusado')
      and quando > now() - interval '10 minutes'
  ) >= 20 then
    return;
  end if;
  insert into public.eventos_seguranca (user_id, tipo) values (v_user, p_tipo);
end;
$$;

revoke execute on function public.registrar_evento_painel(text) from public, anon;
grant execute on function public.registrar_evento_painel(text) to authenticated;

-- O resumo do painel passa a contar também os códigos errados no próprio painel.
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
    'logins_falhos_24h', (select count(*) from public.eventos_seguranca
                           where tipo in ('login_falhou', 'codigo_falhou', 'painel_codigo_falhou')
                             and quando > now() - interval '24 hours')
  );
end;
$$;
