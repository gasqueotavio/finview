-- Comprovantes no Storage: quem ativou a verificação em duas etapas só acessa os arquivos depois
-- de digitar o código (ver a migration 27). Separada porque o PGlite dos testes não tem o schema
-- storage. Não afeta outros buckets.
create policy "comprovantes exigem o segundo fator" on storage.objects
  as restrictive for all to authenticated
  using (bucket_id <> 'comprovantes' or (select public.segundo_fator_ok()))
  with check (bucket_id <> 'comprovantes' or (select public.segundo_fator_ok()));
