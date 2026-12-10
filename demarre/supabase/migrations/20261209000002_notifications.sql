-- Démarre : notifications Web Push
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Abonnements push (un par appareil / navigateur)
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

-- État du timer en cours, pour notifier la fin de session / de pause même app fermée.
create table public.live_timer (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  phase text,                 -- 'work' | 'break' | null (rien en cours ou en pause)
  ends_at timestamptz,        -- fin prévue de la phase (null si en pause)
  block_name text,
  session_number int,
  updated_at timestamptz not null default now()
);

-- Évite d'envoyer deux fois la même notification.
create table public.notification_log (
  user_id uuid not null references auth.users on delete cascade,
  key text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.push_subscriptions enable row level security;
alter table public.live_timer enable row level security;
alter table public.notification_log enable row level security; -- aucune policy : réservé au service role

create policy "owner_all" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "owner_all" on public.live_timer for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Ménage : on garde 30 jours de journal.
create or replace function public.cleanup_notification_log() returns void language sql as $$
  delete from public.notification_log where sent_at < now() - interval '30 days';
$$;
