-- Mantém as rendas ativas sempre com 12 meses de recebimentos gerados à frente.
-- Separado da migration da renda porque o PGlite dos testes não tem pg_cron.
select cron.schedule(
  'finview-gerar-recebimentos',
  '5 6 * * *', -- todo dia às 06:05 UTC (03:05 em Brasília), logo depois dos gastos recorrentes
  $$ select public.gerar_recebimentos_recorrentes(); $$
);
