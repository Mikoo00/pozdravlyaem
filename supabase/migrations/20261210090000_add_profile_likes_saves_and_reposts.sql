alter table public.profiles add column if not exists saved_public boolean not null default false;
create table if not exists public.page_user_activity (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 page_id uuid not null references public.pages(id) on delete cascade,
 activity_type text not null check (activity_type in ('like','save','repost')),
 created_at timestamptz not null default now(),
 unique(user_id,page_id,activity_type)
);
create index if not exists page_user_activity_user_type_created_idx on public.page_user_activity(user_id,activity_type,created_at desc);
alter table public.page_user_activity enable row level security;
drop policy if exists "Users can read own activity and public profile activity" on public.page_user_activity;
create policy "Users can read own activity and public profile activity" on public.page_user_activity for select to authenticated using (
 user_id=(select auth.uid()) or (activity_type <> 'save' and exists(select 1 from public.profiles p where p.user_id=page_user_activity.user_id))
);
drop policy if exists "Users manage own page activity" on public.page_user_activity;
create policy "Users manage own page activity" on public.page_user_activity for all to authenticated using(user_id=(select auth.uid())) with check (
 user_id=(select auth.uid()) and exists(select 1 from public.pages p where p.id=page_user_activity.page_id and p.status='published')
);
grant select,insert,update,delete on public.page_user_activity to authenticated;