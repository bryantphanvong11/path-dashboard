-- Apply once after 001_path.sql in the existing Supabase project's SQL Editor.
-- Opens self-service access for provider-verified GitHub identities only.
-- Preserves every saved document, auth setting, and per-user RLS policy.
begin;
create or replace function public.path_is_allowed() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.identities i
    where i.user_id = (select auth.uid())
      and i.provider = 'github'
      and i.provider_id ~ '^[0-9]+$'
  );
$$;
revoke all on function public.path_is_allowed() from public, anon;
grant execute on function public.path_is_allowed() to authenticated;
commit;
-- The old private allowlist remains intact for recovery, but no longer gates access.
-- No RLS policy, progress table, or user row is removed or rewritten.
