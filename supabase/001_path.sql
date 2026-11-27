-- Run once in the SQL Editor of your own Supabase project.
create schema if not exists path_private;
revoke all on schema path_private from public, anon, authenticated;

create table path_private.allowed_github_accounts (
  github_id text primary key check (github_id ~ '^[0-9]+$'),
  label text not null
);
-- Verified GitHub account bryantphanvong11 (stable account ID).
insert into path_private.allowed_github_accounts (github_id,label)
values ('204090390','bryantphanvong11');

-- Trust provider-managed identities, never editable user_metadata.
create function public.path_is_allowed() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.identities i
    join path_private.allowed_github_accounts a on a.github_id = i.provider_id
    where i.user_id = (select auth.uid()) and i.provider = 'github'
  );
$$;
revoke all on function public.path_is_allowed() from public, anon;
grant execute on function public.path_is_allowed() to authenticated;

create table public.path_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  document jsonb not null check (jsonb_typeof(document) = 'object' and octet_length(document::text) <= 1500000),
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);
alter table public.path_progress enable row level security;
revoke all on public.path_progress from public, anon, authenticated;
grant select, insert, update on public.path_progress to authenticated;
create policy "Read own progress" on public.path_progress for select to authenticated
  using ((select auth.uid()) = user_id and (select public.path_is_allowed()));
create policy "Create own progress" on public.path_progress for insert to authenticated
  with check ((select auth.uid()) = user_id and (select public.path_is_allowed()));
create policy "Update own progress" on public.path_progress for update to authenticated
  using ((select auth.uid()) = user_id and (select public.path_is_allowed()))
  with check ((select auth.uid()) = user_id and (select public.path_is_allowed()));
