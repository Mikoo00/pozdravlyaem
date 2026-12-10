create extension if not exists pg_net with schema extensions;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  type text not null check (type in ('follow','comment','like')),
  title text not null,
  body text not null,
  href text not null default '/notifications',
  source_key text not null unique,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_user_created_idx on public.notifications(user_id, created_at desc);
alter table public.notifications enable row level security;
revoke all on public.notifications from public, anon, authenticated;
grant select, update on public.notifications to authenticated;
drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users mark own notifications read" on public.notifications;
create policy "Users mark own notifications read" on public.notifications for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
drop policy if exists "Users manage own push subscriptions" on public.push_subscriptions;
create policy "Users manage own push subscriptions" on public.push_subscriptions for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists public.push_private_config (
  singleton boolean primary key default true check (singleton),
  vapid_public_key text not null,
  vapid_private_key text not null,
  vapid_subject text not null,
  hook_secret text not null
);
alter table public.push_private_config enable row level security;
revoke all on public.push_private_config from public, anon, authenticated;
grant select on public.push_private_config to service_role;

create or replace function public.dispatch_push_notification()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_secret text;
begin
  select c.hook_secret into v_secret from public.push_private_config c where c.singleton = true;
  if v_secret is not null then
    perform net.http_post(
      url := 'https://wegnyefcoylnhftiyktl.supabase.co/functions/v1/push-dispatch',
      headers := jsonb_build_object('Content-Type','application/json','x-wwishes-secret',v_secret),
      body := jsonb_build_object('notification_id',new.id)
    );
  end if;
  return new;
end; $$;
revoke all on function public.dispatch_push_notification() from public, anon, authenticated;
drop trigger if exists notifications_dispatch_push on public.notifications;
create trigger notifications_dispatch_push after insert on public.notifications for each row execute function public.dispatch_push_notification();

create or replace function public.notify_new_follow()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  select coalesce(p.display_name,'Новый участник') into v_name from public.profiles p where p.user_id = new.follower_id;
  insert into public.notifications(user_id,actor_id,type,title,body,href,source_key)
  values(new.following_id,new.follower_id,'follow','Новый подписчик',v_name || ' подписался на вас','/u/' || new.follower_id::text,'follow:' || new.follower_id::text || ':' || new.following_id::text || ':' || extract(epoch from new.created_at)::text)
  on conflict(source_key) do nothing;
  return new;
end; $$;
revoke all on function public.notify_new_follow() from public, anon, authenticated;
drop trigger if exists follows_create_notification on public.follows;
create trigger follows_create_notification after insert on public.follows for each row execute function public.notify_new_follow();

create or replace function public.notify_new_comment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_slug text;
begin
  if new.status <> 'approved' then return new; end if;
  select p.owner_id,p.slug into v_owner,v_slug from public.pages p where p.id = new.page_id and p.status = 'published';
  if v_owner is null or v_owner = auth.uid() then return new; end if;
  insert into public.notifications(user_id,type,title,body,href,source_key)
  values(v_owner,'comment','Новый комментарий',new.author_name || ': ' || left(new.content,120),'/' || v_slug,'comment:' || new.id::text)
  on conflict(source_key) do nothing;
  return new;
end; $$;
revoke all on function public.notify_new_comment() from public, anon, authenticated;
drop trigger if exists wishes_create_notification on public.wishes;
create trigger wishes_create_notification after insert on public.wishes for each row execute function public.notify_new_comment();

create or replace function public.notify_new_page_like()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_slug text;
begin
  select p.owner_id,p.slug into v_owner,v_slug from public.pages p where p.id = new.page_id and p.status = 'published';
  if v_owner is null then return new; end if;
  insert into public.notifications(user_id,type,title,body,href,source_key)
  values(v_owner,'like','Новая отметка «Нравится»','Кому-то понравилась ваша публикация','/' || v_slug,'like:' || new.page_id::text || ':' || new.visitor_id::text || ':' || extract(epoch from new.created_at)::text)
  on conflict(source_key) do nothing;
  return new;
end; $$;
revoke all on function public.notify_new_page_like() from public, anon, authenticated;
drop trigger if exists page_likes_create_notification on public.page_likes;
create trigger page_likes_create_notification after insert on public.page_likes for each row execute function public.notify_new_page_like();

notify pgrst, 'reload schema';
