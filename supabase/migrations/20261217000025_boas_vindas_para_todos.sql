-- =============================================================================
-- Boas-vindas também para quem já usava o FinView.
--
-- A migration 24 marcou essas contas como concluídas. Agora elas passam pelas
-- boas-vindas no próximo acesso (moeda, releitura dos Termos e da Política,
-- revisão das rendas e contas). Só a marca de conclusão volta a ficar vazia:
-- nenhuma renda, compromisso, lançamento ou outro dado é alterado ou apagado.
-- Quem já concluiu as boas-vindas de verdade (tem o aceite registrado nelas)
-- continua concluído.
-- =============================================================================

update public.perfis p
   set onboarding_concluido_em = null
 where p.onboarding_concluido_em is not null
   and not exists (
     select 1 from public.aceites_termos a
      where a.user_id = p.user_id and a.origem = 'boas_vindas'
   );
