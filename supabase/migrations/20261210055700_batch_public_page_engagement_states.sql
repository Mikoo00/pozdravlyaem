-- Fetch like state and public engagement counts for a feed batch in one RPC.
-- SECURITY INVOKER preserves public.pages RLS; the existing like-state helper
-- checks that the visitor liked a published page.
create or replace function public.get_public_page_engagement_states(p_slugs text[], p_visitor_id uuid)
returns table(slug text, liked boolean, likes bigint, views bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    p.slug,
    public.get_page_like_state(p.id, p_visitor_id) as liked,
    coalesce(p.like_count, 0)::bigint as likes,
    coalesce(p.view_count, 0)::bigint as views
  from public.pages p
  where p.slug = any(coalesce(p_slugs, array[]::text[]))
    and p.status = 'published';
$$;

revoke all on function public.get_public_page_engagement_states(text[], uuid) from public;
grant execute on function public.get_public_page_engagement_states(text[], uuid) to anon, authenticated;
