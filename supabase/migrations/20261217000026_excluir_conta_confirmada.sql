-- =============================================================================
-- Excluir a conta só com login recente.
--
-- O app confere a senha (ou pede para entrar de novo com o Google) antes de excluir, mas a
-- função podia ser chamada direto pela API com qualquer sessão válida, como uma copiada de um
-- computador emprestado. Agora o banco também exige que a sessão tenha entrado com senha ou
-- Google nos últimos 10 minutos.
--
-- A prova é o "amr" do JWT, assinado pelo Supabase: a hora é a do login, não a da renovação do
-- token. Ao conferir a senha, o app abre uma sessão nova e chama esta função com ela.
-- =============================================================================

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

revoke execute on function public.excluir_minha_conta() from public, anon;
grant execute on function public.excluir_minha_conta() to authenticated;
