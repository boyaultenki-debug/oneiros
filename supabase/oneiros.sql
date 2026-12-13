-- Schéma Oneiros (appliqué dans le projet Supabase « prospecteur », tables préfixées oneiros_).
-- Pour autoriser un compte :  insert into public.oneiros_membres (email) values ('ton@email');

create schema if not exists oneiros_private;
revoke all on schema oneiros_private from public, anon;
grant usage on schema oneiros_private to authenticated;

create table public.oneiros_membres (email text primary key check (email = lower(email)));
alter table public.oneiros_membres enable row level security; -- sans policy : invisible via l'API

create or replace function oneiros_private.est_membre() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.oneiros_membres m
                 where m.email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
revoke all on function oneiros_private.est_membre() from public, anon;
grant execute on function oneiros_private.est_membre() to authenticated;

create table public.oneiros_nights (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  sleep_start timestamptz not null,
  wake_end timestamptz not null,
  duration_minutes integer not null check (duration_minutes >= 0),
  dreamed boolean not null,
  dream_text text,
  created_at timestamptz not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  check (wake_end >= sleep_start)
);
create index oneiros_nights_user_sleep_idx on public.oneiros_nights (user_id, sleep_start desc);
alter table public.oneiros_nights enable row level security;
create policy "oneiros_nights : propriétaire membre uniquement" on public.oneiros_nights for all to authenticated
  using ((select auth.uid()) = user_id and (select oneiros_private.est_membre()))
  with check ((select auth.uid()) = user_id and (select oneiros_private.est_membre()));

create table public.oneiros_sessions (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  sleep_start timestamptz not null,
  wake_end timestamptz,
  stage text check (stage in ('confirmShort', 'confirmLong', 'wake', 'dreamForm')),
  updated_at timestamptz not null default now()
);
alter table public.oneiros_sessions enable row level security;
create policy "oneiros_sessions : propriétaire membre uniquement" on public.oneiros_sessions for all to authenticated
  using ((select auth.uid()) = user_id and (select oneiros_private.est_membre()))
  with check ((select auth.uid()) = user_id and (select oneiros_private.est_membre()));

grant select, insert, update, delete on public.oneiros_nights, public.oneiros_sessions to authenticated;
revoke all on public.oneiros_nights, public.oneiros_sessions, public.oneiros_membres from anon;
