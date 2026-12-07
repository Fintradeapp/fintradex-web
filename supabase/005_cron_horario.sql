-- Opcional: llama cada hora a /api/cron desde Supabase (pg_cron + pg_net).
-- Útil con el plan Hobby de Vercel, que solo permite crons diarios.
-- Antes de ejecutarlo, sustituye TU-DOMINIO y TU_CRON_SECRET (el mismo valor que en Vercel).
create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('TU_CRON_SECRET', 'fintradex_cron_secret');

select cron.schedule(
  'fintradex-cron-horario',
  '0 * * * *',
  $$
  select net.http_get(
    url := 'https://TU-DOMINIO/api/cron',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'fintradex_cron_secret')
    )
  );
  $$
);
