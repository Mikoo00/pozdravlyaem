create table if not exists public.follows (
  follower_id uuid not null references public.profiles(user_id) on delete cascade,
  following_id uuid not null references public.profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint follows_pk primary key (follower_id, following_id),
  constraint follows_no_self check (follower_id <> following_id)
);
create index if not exists follows_following_id_idx on public.follows(following_id);
create index if not exists follows_follower_id_idx on public.follows(follower_id);
alter table public.follows enable row level security;
revoke all on public.follows from public, anon, authenticated;
grant select on public.follows to anon, authenticated;
grant insert, delete on public.follows to authenticated;
drop policy if exists "Public can read follow relationships" on public.follows;
create policy "Public can read follow relationships" on public.follows
  for select to anon, authenticated using (true);
drop policy if exists "Users can follow as themselves" on public.follows;
create policy "Users can follow as themselves" on public.follows
  for insert to authenticated
  with check ((select auth.uid()) = follower_id and follower_id <> following_id);
drop policy if exists "Users can unfollow as themselves" on public.follows;
create policy "Users can unfollow as themselves" on public.follows
  for delete to authenticated
  using ((select auth.uid()) = follower_id);
drop policy if exists "Public can read profile cards for published organizers" on public.profiles;
drop policy if exists "Public can read profile cards" on public.profiles;
create policy "Public can read profile cards" on public.profiles
  for select to anon, authenticated using (true);
notify pgrst, 'reload schema';
