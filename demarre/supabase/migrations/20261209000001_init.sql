-- Démarre : schéma initial (routine, micro-actions, sessions, scores, niveaux, réglages)
-- Chaque ligne appartient à un utilisateur (RLS). Un seul utilisateur en pratique : toi.

-- `synced_at` est posé par le serveur à chaque écriture : c'est lui qui sert à la synchro
-- incrémentale (fiable même si l'horloge du téléphone est décalée ou si une modif hors ligne
-- arrive en retard). `updated_at` (heure du client) sert à départager deux versions.
create or replace function public.touch_synced_at()
returns trigger language plpgsql as $$
begin
  new.synced_at := now();
  return new;
end $$;

create table public.settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  available_hours numeric not null default 10,
  timezone text not null default 'Europe/Paris',
  tiktok_goal_hours numeric not null default 6,
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);

create table public.blocks (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  subject text not null default 'autre',
  start_time text not null,            -- "HH:MM", heure locale
  duration_min int not null,
  session_min int not null,
  break_min int not null,
  color text not null,
  goal text not null default '',
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);

create table public.micro_actions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  block_id uuid not null,
  text text not null,
  done boolean not null default false,
  level int not null default 1,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);

create table public.sessions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  block_id uuid not null,
  date date not null,
  started_at timestamptz not null,
  ended_at timestamptz,
  worked_sec int not null default 0,
  action_text text not null default '',
  resume_note text not null default '',
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);

create table public.assessments (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  session_id uuid not null,
  subject text not null,
  level int not null,
  quiz_score numeric,
  exercise_score numeric,
  total_score numeric,
  self_rating int check (self_rating between 1 and 5),
  payload jsonb not null default '{}',
  created_at timestamptz not null default now(),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);

-- Historique des niveaux : une ligne à chaque changement (ou révision) de niveau.
create table public.level_events (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  subject text not null,
  level int not null,
  previous_level int not null,
  score numeric not null,
  created_at timestamptz not null default now(),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['settings','blocks','micro_actions','sessions','assessments','level_events'] loop
    execute format('create trigger %I_synced before insert or update on public.%I for each row execute function public.touch_synced_at()', t, t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "owner_all" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('create index %I_user_synced on public.%I (user_id, synced_at)', t, t);
  end loop;
end $$;
