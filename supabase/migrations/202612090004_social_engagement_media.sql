-- Social engagement, public comments, and GIF/video media support.
alter table public.pages
  add column if not exists view_count bigint not null default 0 check (view_count >= 0),
  add column if not exists like_count bigint not null default 0 check (like_count >= 0),
  add column if not exists media_path text,
  add column if not exists media_type text check (media_type in ('image/gif','video/mp4','video/webm') or media_type is null);
alter table public.wishes alter column status set default 'approved';
update public.wishes set status = 'approved' where status = 'pending';

create table if not exists public.page_likes (
  page_id uuid not null references public.pages(id) on delete cascade,
  visitor_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (page_id, visitor_id)
);
alter table public.page_likes enable row level security;
revoke all on public.page_likes from anon, authenticated;

create table if not exists public.page_views (
  page_id uuid not null references public.pages(id) on delete cascade,
  visitor_id uuid not null,
  viewed_on date not null default current_date,
  created_at timestamptz not null default now(),
  primary key (page_id, visitor_id, viewed_on)
);
alter table public.page_views enable row level security;
revoke all on public.page_views from anon, authenticated;

create or replace function public.toggle_page_like(p_page_id uuid, p_visitor_id uuid)
returns table(liked boolean, like_count bigint)
language plpgsql security definer set search_path = ''
as $$
declare v_page_id uuid; v_liked boolean;
begin
  if p_visitor_id is null then raise exception 'visitor_id_required'; end if;
  select p.id into v_page_id from public.pages p
  where p.id = p_page_id and p.status = 'published' for update;
  if v_page_id is null then raise exception 'page_not_found'; end if;
  if exists (select 1 from public.page_likes l where l.page_id = p_page_id and l.visitor_id = p_visitor_id) then
    delete from public.page_likes l where l.page_id = p_page_id and l.visitor_id = p_visitor_id;
    update public.pages p set like_count = greatest(0, p.like_count - 1) where p.id = p_page_id;
    v_liked := false;
  else
    insert into public.page_likes(page_id, visitor_id) values (p_page_id, p_visitor_id) on conflict do nothing;
    if found then update public.pages p set like_count = p.like_count + 1 where p.id = p_page_id; end if;
    v_liked := true;
  end if;
  return query select v_liked, p.like_count from public.pages p where p.id = p_page_id;
end;
$$;

create or replace function public.record_page_view(p_page_id uuid, p_visitor_id uuid)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare v_count bigint;
begin
  if p_visitor_id is null then raise exception 'visitor_id_required'; end if;
  perform 1 from public.pages p where p.id = p_page_id and p.status = 'published' for update;
  if not found then raise exception 'page_not_found'; end if;
  insert into public.page_views(page_id, visitor_id, viewed_on)
  values (p_page_id, p_visitor_id, current_date) on conflict do nothing;
  if found then update public.pages p set view_count = p.view_count + 1 where p.id = p_page_id; end if;
  select p.view_count into v_count from public.pages p where p.id = p_page_id;
  return v_count;
end;
$$;

create or replace function public.get_page_like_state(p_page_id uuid, p_visitor_id uuid)
returns boolean language sql security definer set search_path = ''
as $$
  select exists (
    select 1 from public.page_likes l
    join public.pages p on p.id = l.page_id
    where l.page_id = p_page_id and l.visitor_id = p_visitor_id and p.status = 'published'
  );
$$;

revoke all on function public.toggle_page_like(uuid, uuid) from public;
revoke all on function public.record_page_view(uuid, uuid) from public;
revoke all on function public.get_page_like_state(uuid, uuid) from public;
grant execute on function public.toggle_page_like(uuid, uuid) to anon, authenticated;
grant execute on function public.record_page_view(uuid, uuid) to anon, authenticated;
grant execute on function public.get_page_like_state(uuid, uuid) to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media','media',true,52428800,array['image/gif','video/mp4','video/webm'])
on conflict (id) do update set public = true, file_size_limit = 52428800,
allowed_mime_types = array['image/gif','video/mp4','video/webm'];
drop policy if exists "Public read media" on storage.objects;
create policy "Public read media" on storage.objects for select to anon, authenticated using (bucket_id = 'media');
drop policy if exists "Owners upload media" on storage.objects;
create policy "Owners upload media" on storage.objects for insert to authenticated
with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Owners delete media" on storage.objects;
create policy "Owners delete media" on storage.objects for delete to authenticated
using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
