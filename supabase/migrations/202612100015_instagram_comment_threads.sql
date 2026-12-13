-- Instagram-style comment threads and per-comment likes for WWishes.
alter table public.wishes
  add column if not exists parent_wish_id uuid references public.wishes(id) on delete cascade;
create index if not exists wishes_parent_created_idx on public.wishes(parent_wish_id, created_at);

create table if not exists public.wish_likes (
  wish_id uuid not null references public.wishes(id) on delete cascade,
  visitor_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (wish_id, visitor_id)
);
alter table public.wish_likes enable row level security;
revoke all on public.wish_likes from public, anon, authenticated;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace function private.submit_public_reply(p_slug text,p_parent_wish_id uuid,p_author_name text,p_content text)
returns table(id uuid,author_name text,content text,created_at timestamptz,parent_wish_id uuid)
language plpgsql security definer set search_path = '' as $$
declare v_page_id uuid;
begin
  if p_slug is null or char_length(p_slug)<8 or char_length(p_slug)>64
    or p_author_name is null or char_length(btrim(p_author_name))<2 or char_length(btrim(p_author_name))>60
    or p_content is null or char_length(btrim(p_content))<2 or char_length(btrim(p_content))>1000
    or p_parent_wish_id is null then raise exception 'invalid_reply'; end if;
  select p.id into v_page_id from public.pages p where p.slug=p_slug and p.status='published';
  if v_page_id is null then raise exception 'page_not_found'; end if;
  if not exists(select 1 from public.wishes w where w.id=p_parent_wish_id and w.page_id=v_page_id and w.parent_wish_id is null and w.status='approved') then
    raise exception 'parent_comment_not_found';
  end if;
  return query insert into public.wishes(page_id,author_name,content,status,parent_wish_id)
  values(v_page_id,btrim(p_author_name),btrim(p_content),'approved',p_parent_wish_id)
  returning wishes.id,wishes.author_name,wishes.content,wishes.created_at,wishes.parent_wish_id;
end; $$;

create or replace function private.toggle_wish_like(p_wish_id uuid,p_visitor_id uuid)
returns table(liked boolean,like_count bigint)
language plpgsql security definer set search_path = '' as $$
declare v_page_id uuid; v_liked boolean; v_count bigint;
begin
  if p_visitor_id is null then raise exception 'visitor_id_required'; end if;
  select w.page_id into v_page_id from public.wishes w join public.pages p on p.id=w.page_id
  where w.id=p_wish_id and w.status='approved' and p.status='published' for update of w;
  if v_page_id is null then raise exception 'comment_not_found'; end if;
  if exists(select 1 from public.wish_likes l where l.wish_id=p_wish_id and l.visitor_id=p_visitor_id) then
    delete from public.wish_likes l where l.wish_id=p_wish_id and l.visitor_id=p_visitor_id; v_liked:=false;
  else
    insert into public.wish_likes(wish_id,visitor_id) values(p_wish_id,p_visitor_id) on conflict do nothing; v_liked:=true;
  end if;
  select count(*) into v_count from public.wish_likes l where l.wish_id=p_wish_id;
  return query select v_liked,v_count;
end; $$;

create or replace function private.get_wish_like_states(p_wish_ids uuid[],p_visitor_id uuid)
returns table(wish_id uuid,like_count bigint,liked boolean)
language sql stable security definer set search_path = '' as $$
  select w.id,count(l.visitor_id)::bigint,
    coalesce(bool_or(l.visitor_id=p_visitor_id),false)
  from public.wishes w
  join public.pages p on p.id=w.page_id
  left join public.wish_likes l on l.wish_id=w.id
  where w.id=any(p_wish_ids) and w.status='approved' and p.status='published'
  group by w.id;
$$;

create or replace function public.submit_public_reply(p_slug text,p_parent_wish_id uuid,p_author_name text,p_content text)
returns table(id uuid,author_name text,content text,created_at timestamptz,parent_wish_id uuid)
language sql security invoker set search_path = '' as $$
  select * from private.submit_public_reply(p_slug,p_parent_wish_id,p_author_name,p_content);
$$;
create or replace function public.toggle_wish_like(p_wish_id uuid,p_visitor_id uuid)
returns table(liked boolean,like_count bigint)
language sql security invoker set search_path = '' as $$
  select * from private.toggle_wish_like(p_wish_id,p_visitor_id);
$$;
create or replace function public.get_wish_like_states(p_wish_ids uuid[],p_visitor_id uuid)
returns table(wish_id uuid,like_count bigint,liked boolean)
language sql security invoker set search_path = '' as $$
  select * from private.get_wish_like_states(p_wish_ids,p_visitor_id);
$$;
revoke all on function private.submit_public_reply(text,uuid,text,text) from public;
revoke all on function private.toggle_wish_like(uuid,uuid) from public;
revoke all on function private.get_wish_like_states(uuid[],uuid) from public;
grant execute on function private.submit_public_reply(text,uuid,text,text) to anon,authenticated;
grant execute on function private.toggle_wish_like(uuid,uuid) to anon,authenticated;
grant execute on function private.get_wish_like_states(uuid[],uuid) to anon,authenticated;
revoke all on function public.submit_public_reply(text,uuid,text,text) from public;
revoke all on function public.toggle_wish_like(uuid,uuid) from public;
revoke all on function public.get_wish_like_states(uuid[],uuid) from public;
grant execute on function public.submit_public_reply(text,uuid,text,text) to anon,authenticated;
grant execute on function public.toggle_wish_like(uuid,uuid) to anon,authenticated;
grant execute on function public.get_wish_like_states(uuid[],uuid) to anon,authenticated;
comment on schema private is 'Internal implementation schema. Do not add to Supabase exposed schemas.';
notify pgrst,'reload schema';
