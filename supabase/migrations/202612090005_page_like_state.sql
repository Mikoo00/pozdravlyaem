create or replace function public.get_page_like_state(p_page_id uuid, p_visitor_id uuid)
returns boolean language sql security definer set search_path = ''
as $$
  select exists (select 1 from public.page_likes l join public.pages p on p.id = l.page_id where l.page_id = p_page_id and l.visitor_id = p_visitor_id and p.status = 'published');
$$;
revoke all on function public.get_page_like_state(uuid, uuid) from public;
grant execute on function public.get_page_like_state(uuid, uuid) to anon, authenticated;
