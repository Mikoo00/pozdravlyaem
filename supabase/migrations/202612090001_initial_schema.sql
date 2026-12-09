-- Поздравляем! Initial schema. Apply once to a fresh Supabase project.
create extension if not exists pgcrypto;

create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slug text unique,
  occasion text not null check (char_length(occasion) between 2 and 40),
  recipient_name text not null check (char_length(recipient_name) between 1 and 60),
  title text not null check (char_length(title) between 1 and 100),
  message text not null check (char_length(message) between 1 and 3000),
  cover_path text,
  status text not null default 'draft' check (status in ('draft','published','unpublished')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint published_pages_need_slug check (status <> 'published' or slug is not null)
);

create table if not exists public.wishes (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references public.pages(id) on delete cascade,
  author_name text not null check (char_length(author_name) between 2 and 60),
  content text not null check (char_length(content) between 2 and 1000),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

create index if not exists pages_owner_created_idx on public.pages(owner_id, created_at desc);
create index if not exists pages_slug_status_idx on public.pages(slug, status);
create index if not exists wishes_page_status_created_idx on public.wishes(page_id, status, created_at);

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists pages_set_updated_at on public.pages;
create trigger pages_set_updated_at before update on public.pages
for each row execute function public.set_updated_at();

alter table public.pages enable row level security;
alter table public.wishes enable row level security;

grant select, insert, update, delete on public.pages to authenticated;
grant select, insert, update, delete on public.wishes to authenticated;
grant select on public.pages to anon;
grant select, insert on public.wishes to anon;

drop policy if exists "Owners read their pages" on public.pages;
create policy "Owners read their pages" on public.pages for select to authenticated
using ((select auth.uid()) = owner_id);
drop policy if exists "Owners create their pages" on public.pages;
create policy "Owners create their pages" on public.pages for insert to authenticated
with check ((select auth.uid()) = owner_id);
drop policy if exists "Owners update their pages" on public.pages;
create policy "Owners update their pages" on public.pages for update to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);
drop policy if exists "Owners delete their pages" on public.pages;
create policy "Owners delete their pages" on public.pages for delete to authenticated
using ((select auth.uid()) = owner_id);
drop policy if exists "Public can read published pages" on public.pages;
create policy "Public can read published pages" on public.pages for select to anon, authenticated
using (status = 'published');

drop policy if exists "Owners read wishes for their pages" on public.wishes;
create policy "Owners read wishes for their pages" on public.wishes for select to authenticated
using (exists (select 1 from public.pages p where p.id = page_id and p.owner_id = (select auth.uid())));
drop policy if exists "Public can read approved wishes" on public.wishes;
create policy "Public can read approved wishes" on public.wishes for select to anon, authenticated
using (status = 'approved' and exists (select 1 from public.pages p where p.id = page_id and p.status = 'published'));
drop policy if exists "Visitors submit pending wishes" on public.wishes;
create policy "Visitors submit pending wishes" on public.wishes for insert to anon, authenticated
with check (status = 'pending' and exists (select 1 from public.pages p where p.id = page_id and p.status = 'published'));
drop policy if exists "Owners moderate wishes" on public.wishes;
create policy "Owners moderate wishes" on public.wishes for update to authenticated
using (exists (select 1 from public.pages p where p.id = page_id and p.owner_id = (select auth.uid())))
with check (status in ('pending','approved','rejected') and exists (select 1 from public.pages p where p.id = page_id and p.owner_id = (select auth.uid())));
drop policy if exists "Owners delete wishes" on public.wishes;
create policy "Owners delete wishes" on public.wishes for delete to authenticated
using (exists (select 1 from public.pages p where p.id = page_id and p.owner_id = (select auth.uid())));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('covers','covers',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "Public read covers" on storage.objects;
create policy "Public read covers" on storage.objects for select to anon, authenticated
using (bucket_id = 'covers');
drop policy if exists "Owners upload covers" on storage.objects;
create policy "Owners upload covers" on storage.objects for insert to authenticated
with check (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Owners update covers" on storage.objects;
create policy "Owners update covers" on storage.objects for update to authenticated
using (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Owners delete covers" on storage.objects;
create policy "Owners delete covers" on storage.objects for delete to authenticated
using (bucket_id = 'covers' and (storage.foldername(name))[1] = (select auth.uid())::text);
