-- Apply after 001_path.sql. Opens enrollment; existing rows and ownership policies stay intact.
begin;
create or replace function public.path_is_allowed() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.identities i
    where i.user_id = (select auth.uid()) and i.provider = 'github'
  );
$$;
revoke all on function public.path_is_allowed() from public, anon;
grant execute on function public.path_is_allowed() to authenticated;
commit;
