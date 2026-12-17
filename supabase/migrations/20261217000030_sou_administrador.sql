-- =============================================================================
-- "Sou administrador?" para o FinView mostrar, em Minha conta, o botão que abre o painel.
--
-- Diz só se a própria conta está em "administradores" (a tabela continua fechada). Como as
-- outras funções chamadas pelo usuário, respeita a verificação em duas etapas: sem o código
-- nesta sessão, responde falso.
-- =============================================================================

create or replace function public.sou_administrador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.segundo_fator_ok()
     and exists (select 1 from public.administradores a where a.user_id = auth.uid());
$$;

revoke execute on function public.sou_administrador() from public, anon;
grant execute on function public.sou_administrador() to authenticated;
