-- =============================================================================
-- Perfil da conta e boas-vindas (onboarding).
--
-- perfis          preferências da conta: a moeda em que os valores aparecem e quando
--                 a pessoa terminou as boas-vindas. Sem linha = conta nova, que ainda
--                 vai passar pelas boas-vindas (moeda padrão: real).
-- aceites_termos  registro de cada aceite dos Termos de Uso e da Política de
--                 Privacidade (versão e momento). Só cresce: o usuário registra e lê,
--                 não edita nem apaga (some junto com a conta).
--
-- A moeda é um código ISO 4217 ("BRL", "EUR", "USD", "ARS"...): não é texto livre,
-- por isso não é cifrada (como valores e datas, fica em claro).
-- =============================================================================

create table public.perfis (
  user_id                 uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  moeda                   text not null default 'BRL' check (moeda ~ '^[A-Z]{3}$'),
  onboarding_concluido_em timestamptz,
  criado_em               timestamptz not null default now(),
  atualizado_em           timestamptz not null default now()
);

create trigger perfis_atualizado_em before update on public.perfis
  for each row execute function public.tocar_atualizado_em();

create table public.aceites_termos (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- AAAA-MM-DD: a vigência de cada documento aceito
  termos_versao   text not null check (termos_versao ~ '^\d{4}-\d{2}-\d{2}$'),
  politica_versao text not null check (politica_versao ~ '^\d{4}-\d{2}-\d{2}$'),
  -- cadastro (caixa marcada ao criar a conta) ou boas-vindas (releitura no primeiro acesso)
  origem          text not null check (origem in ('cadastro', 'boas_vindas')),
  aceito_em       timestamptz not null default now()
);

create index aceites_termos_user_idx on public.aceites_termos (user_id, aceito_em);

-- RLS -------------------------------------------------------------------------

alter table public.perfis enable row level security;
alter table public.aceites_termos enable row level security;

create policy "dono vê seu perfil" on public.perfis
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria seu perfil" on public.perfis
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera seu perfil" on public.perfis
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "dono vê seus aceites" on public.aceites_termos
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono registra seus aceites" on public.aceites_termos
  for insert to authenticated with check ((select auth.uid()) = user_id);

revoke all on public.perfis, public.aceites_termos from anon;
revoke truncate, references, trigger on public.perfis, public.aceites_termos from authenticated;
-- O perfil some com a conta (on delete cascade); o aceite é um registro, não se edita.
revoke delete on public.perfis from authenticated;
revoke update, delete on public.aceites_termos from authenticated;

-- Quem já usava o FinView antes das boas-vindas não passa por elas: já configurou tudo.
-- "Já usava" = já entrou alguma vez (o primeiro login cria as categorias padrão); conta
-- criada e nunca confirmada passa pelas boas-vindas no primeiro acesso.
insert into public.perfis (user_id, onboarding_concluido_em)
select distinct user_id, now() from public.categorias
on conflict (user_id) do nothing;

-- Moeda do dono de um link de agenda (.ics), para o título dos eventos.
-- Mesmo acesso de feed_agenda: quem tem o link. Sem link válido, real (não revela nada).
create function public.moeda_da_agenda(p_token_hash text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.moeda
       from public.agenda_links a
       join public.perfis p on p.user_id = a.user_id
      where a.token_hash = p_token_hash),
    'BRL'
  );
$$;

revoke execute on function public.moeda_da_agenda(text) from public;
grant execute on function public.moeda_da_agenda(text) to anon, authenticated;
