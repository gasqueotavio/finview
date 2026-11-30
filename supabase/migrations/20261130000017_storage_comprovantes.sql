-- =============================================================================
-- Bucket privado dos comprovantes (Supabase Storage).
--
-- Separada da migration da tabela porque o schema storage não existe no PGlite dos
-- testes (tests/banco.ts pula as migrations com "storage" no nome).
--
-- Os arquivos chegam já cifrados pela aplicação (AES-256-GCM, chave do usuário), por
-- isso o tipo aceito é só application/octet-stream. Caminho: "<user_id>/<uuid>".
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'comprovantes',
  'comprovantes',
  false,
  -- 4 MB do arquivo original + os 29 bytes de versão, IV e tag da cifragem (com folga).
  4194304 + 1024,
  array['application/octet-stream']
)
on conflict (id) do nothing;

-- Cada pessoa só mexe na própria pasta. A aplicação usa a sessão do usuário para enviar,
-- ler e remover; a remoção pela fila (arquivos_para_apagar) usa a chave de serviço.
create policy "dono envia seus comprovantes" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'comprovantes' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "dono lê seus comprovantes" on storage.objects
  for select to authenticated
  using (bucket_id = 'comprovantes' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "dono remove seus comprovantes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'comprovantes' and (storage.foldername(name))[1] = (select auth.uid())::text);
