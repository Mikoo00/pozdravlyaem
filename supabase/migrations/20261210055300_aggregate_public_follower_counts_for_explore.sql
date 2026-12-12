-- Aggregate follower counts in Postgres instead of transferring every follow row.
-- This function is SECURITY INVOKER and follows the public read policy on follows.
create or replace function public.get_public_follower_counts(p_user_ids uuid[])
returns table(user_id uuid, follower_count bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select f.following_id as user_id, count(*)::bigint as follower_count
  from public.follows f
  where f.following_id = any(coalesce(p_user_ids, array[]::uuid[]))
  group by f.following_id;
$$;

revoke all on function public.get_public_follower_counts(uuid[]) from public;
grant execute on function public.get_public_follower_counts(uuid[]) to anon, authenticated;
