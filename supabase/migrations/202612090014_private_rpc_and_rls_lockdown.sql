-- Harden the exposed data API while preserving the deliberately public engagement/comment actions.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

-- Keep sensitive counters and visitor identifiers inaccessible through direct table access.
drop policy if exists "No direct access to page likes" on public.page_likes;
create policy "No direct access to page likes"
  on public.page_likes as restrictive for all to anon, authenticated
  using (false) with check (false);
drop policy if exists "No direct access to page views" on public.page_views;
create policy "No direct access to page views"
  on public.page_views as restrictive for all to anon, authenticated
  using (false) with check (false);
revoke all on public.page_likes, public.page_views from anon, authenticated, public;

-- Public profile cards are visible only for organizers who actually have a published page.
drop policy if exists "Public can read profile cards" on public.profiles;
create policy "Public can read profile cards for published organizers"
  on public.profiles for select to anon, authenticated
  using (
    exists (
      select 1 from public.pages p
      where p.owner_id = profiles.user_id and p.status = 'published'
    )
  );

-- Move the narrowly-scoped SECURITY DEFINER implementations out of the exposed API schema.
-- PostgREST can call only the SECURITY INVOKER wrappers in public; the private schema
-- must remain absent from Supabase's exposed schemas configuration.
alter function public.toggle_page_like(uuid, uuid) set schema private;
alter function public.record_page_view(uuid, uuid) set schema private;
alter function public.get_page_like_state(uuid, uuid) set schema private;
alter function public.submit_public_comment(text, text, text) set schema private;

create or replace function public.toggle_page_like(p_page_id uuid, p_visitor_id uuid)
returns table(liked boolean, like_count bigint)
language sql
security invoker
set search_path = ''
as $$ select * from private.toggle_page_like(p_page_id, p_visitor_id); $$;

create or replace function public.record_page_view(p_page_id uuid, p_visitor_id uuid)
returns bigint
language sql
security invoker
set search_path = ''
as $$ select private.record_page_view(p_page_id, p_visitor_id); $$;

create or replace function public.get_page_like_state(p_page_id uuid, p_visitor_id uuid)
returns boolean
language sql
security invoker
set search_path = ''
as $$ select private.get_page_like_state(p_page_id, p_visitor_id); $$;

create or replace function public.submit_public_comment(p_slug text, p_author_name text, p_content text)
returns table(id uuid, author_name text, content text, created_at timestamptz)
language sql
security invoker
set search_path = ''
as $$ select * from private.submit_public_comment(p_slug, p_author_name, p_content); $$;

revoke all on function public.toggle_page_like(uuid, uuid) from public;
revoke all on function public.record_page_view(uuid, uuid) from public;
revoke all on function public.get_page_like_state(uuid, uuid) from public;
revoke all on function public.submit_public_comment(text, text, text) from public;
grant execute on function public.toggle_page_like(uuid, uuid) to anon, authenticated;
grant execute on function public.record_page_view(uuid, uuid) to anon, authenticated;
grant execute on function public.get_page_like_state(uuid, uuid) to anon, authenticated;
grant execute on function public.submit_public_comment(text, text, text) to anon, authenticated;

comment on schema private is 'Internal implementation schema. Do not add to Supabase exposed schemas.';
comment on function private.toggle_page_like(uuid, uuid) is 'Narrow SECURITY DEFINER operation exposed only through a SECURITY INVOKER RPC wrapper.';
comment on function private.record_page_view(uuid, uuid) is 'Narrow SECURITY DEFINER operation exposed only through a SECURITY INVOKER RPC wrapper.';
comment on function private.get_page_like_state(uuid, uuid) is 'Narrow SECURITY DEFINER read exposed only through a SECURITY INVOKER RPC wrapper.';
comment on function private.submit_public_comment(text, text, text) is 'Narrow SECURITY DEFINER insert exposed only through a SECURITY INVOKER RPC wrapper.';
notify pgrst, 'reload schema';
