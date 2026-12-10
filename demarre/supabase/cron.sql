-- À coller UNE FOIS dans Supabase → SQL Editor, après avoir remplacé :
--   TON_PROJECT_REF  → l'identifiant de ton projet (ex. abcdefghijklmnop)
--   TON_CRON_SECRET  → la même valeur que le secret CRON_SECRET des Edge Functions
-- Lance l'Edge Function notify-cron chaque minute.

select cron.unschedule(jobname) from cron.job where jobname in ('demarre-notify', 'demarre-cleanup');

select cron.schedule(
  'demarre-notify',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://TON_PROJECT_REF.supabase.co/functions/v1/notify-cron',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'TON_CRON_SECRET'),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
  $$
);

select cron.schedule('demarre-cleanup', '17 3 * * *', $$ select public.cleanup_notification_log(); $$);

-- Vérifier : select * from cron.job;  et les derniers appels : select * from net._http_response order by created desc limit 5;
