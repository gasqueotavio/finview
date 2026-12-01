-- =============================================================================
-- Código para pagamento e comprovantes anexados aos lançamentos.
--
-- lancamentos.codigo_pagamento_enc  linha digitável do boleto ou Pix copia e cola (cifrado)
-- comprovantes                      arquivos (boleto, comprovante, nota) de um lançamento.
--                                   O conteúdo fica no Storage (bucket "comprovantes"),
--                                   cifrado pela aplicação; aqui ficam só os metadados.
-- arquivos_para_apagar              fila de arquivos do Storage a remover.
--
-- Por que a fila: um comprovante some em cascata por vários caminhos (excluir o gasto, o
-- compromisso, replanejar o ano, excluir a conta), e o Storage não deixa apagar arquivos
-- por SQL. O trigger anota o caminho e o servidor apaga o arquivo pela API do Storage
-- (logo depois da ação e, de novo, no cron diário).
-- =============================================================================

alter table public.lancamentos
  add column codigo_pagamento_enc text check (codigo_pagamento_enc like 'v1.%'),
  -- Para a FK composta (lancamento_id, user_id) dos comprovantes.
  add constraint lancamentos_id_user_id_key unique (id, user_id);

-- A view usa l.*, que o Postgres expande na criação: recriar para incluir a coluna nova.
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
-- comprovantes
-- -----------------------------------------------------------------------------
create table public.comprovantes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lancamento_id uuid not null,
  -- "<user_id>/<uuid>" no bucket: a primeira pasta é o dono (as policies do Storage conferem).
  caminho       text not null unique check (caminho ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}$'),
  nome_enc      text not null check (nome_enc like 'v1.%'),
  tipo          text not null check (tipo in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  -- Tamanho do arquivo original (antes de cifrar). 4 MB: cabe no limite de 4,5 MB por requisição da Vercel.
  tamanho       integer not null check (tamanho > 0 and tamanho <= 4194304),
  criado_em     timestamptz not null default now(),

  foreign key (lancamento_id, user_id)
    references public.lancamentos (id, user_id) on delete cascade,
  check (split_part(caminho, '/', 1) = user_id::text)
);

create index comprovantes_lancamento_idx on public.comprovantes (lancamento_id);
create index comprovantes_user_idx on public.comprovantes (user_id);

alter table public.comprovantes enable row level security;

create policy "dono vê seus comprovantes" on public.comprovantes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono anexa seus comprovantes" on public.comprovantes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono remove seus comprovantes" on public.comprovantes
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Comprovante não se edita: troca-se removendo e anexando outro.
revoke update, truncate, references, trigger on public.comprovantes from authenticated;
revoke all on public.comprovantes from anon;

-- Limites: 5 arquivos por lançamento e 500 por conta.
-- security definer para contar todos os do usuário mesmo que o RLS mude um dia.
create or replace function public.limitar_comprovantes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Serializa anexos simultâneos do mesmo usuário (senão dois inserts passariam juntos pelo limite).
  perform pg_advisory_xact_lock(hashtext('comprovantes:' || new.user_id::text));

  if (select count(*) from public.comprovantes where lancamento_id = new.lancamento_id) >= 5 then
    raise exception 'Limite de 5 arquivos por lançamento' using errcode = 'P0001';
  end if;
  if (select count(*) from public.comprovantes where user_id = new.user_id) >= 500 then
    raise exception 'Limite de 500 arquivos por conta' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger comprovantes_limite before insert on public.comprovantes
  for each row execute function public.limitar_comprovantes();

-- -----------------------------------------------------------------------------
-- Fila de arquivos a apagar do Storage
-- -----------------------------------------------------------------------------
create table public.arquivos_para_apagar (
  caminho   text primary key,
  criado_em timestamptz not null default now()
);

-- Só o servidor (service_role) lê e esvazia a fila.
alter table public.arquivos_para_apagar enable row level security;
revoke all on public.arquivos_para_apagar from authenticated, anon;

create or replace function public.enfileirar_arquivo_apagado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.arquivos_para_apagar (caminho) values (old.caminho) on conflict do nothing;
  return old;
end;
$$;

create trigger comprovantes_apagado after delete on public.comprovantes
  for each row execute function public.enfileirar_arquivo_apagado();

revoke execute on function public.limitar_comprovantes() from public, anon, authenticated;
revoke execute on function public.enfileirar_arquivo_apagado() from public, anon, authenticated;
