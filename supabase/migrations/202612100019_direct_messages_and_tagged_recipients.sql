-- WWishes: direct messaging, in-chat greeting shares and tagged recipients.
alter table public.pages add column if not exists recipient_user_id uuid references auth.users(id) on delete set null;
create index if not exists pages_recipient_user_idx on public.pages(recipient_user_id) where recipient_user_id is not null;

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);
create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key(conversation_id,user_id)
);
create index if not exists conversation_members_user_idx on public.conversation_members(user_id,conversation_id);
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  content text not null default '' check (char_length(content) <= 4000),
  shared_page_id uuid references public.pages(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint message_has_content_or_share check (char_length(trim(content)) > 0 or shared_page_id is not null)
);
create index if not exists messages_conversation_created_idx on public.messages(conversation_id,created_at desc);
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
revoke all on public.conversations,public.conversation_members,public.messages from anon,public;
grant select,insert,update on public.conversations to authenticated;
grant select,insert,update,delete on public.conversation_members to authenticated;
grant select,insert on public.messages to authenticated;

create or replace function public.is_conversation_member(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.conversation_members m where m.conversation_id=p_conversation_id and m.user_id=(select auth.uid()));
$$;
revoke all on function public.is_conversation_member(uuid) from public,anon;
grant execute on function public.is_conversation_member(uuid) to authenticated;

drop policy if exists "Members read conversations" on public.conversations;
create policy "Members read conversations" on public.conversations for select to authenticated using (public.is_conversation_member(id));
drop policy if exists "Authenticated create conversations" on public.conversations;
create policy "Authenticated create conversations" on public.conversations for insert to authenticated with check (true);
drop policy if exists "Members read conversation members" on public.conversation_members;
create policy "Members read conversation members" on public.conversation_members for select to authenticated using (public.is_conversation_member(conversation_id));
drop policy if exists "Users join conversations as themselves" on public.conversation_members;
create policy "Users join conversations as themselves" on public.conversation_members for insert to authenticated with check (user_id=(select auth.uid()));
drop policy if exists "Users update own membership" on public.conversation_members;
create policy "Users update own membership" on public.conversation_members for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
drop policy if exists "Members read messages" on public.messages;
create policy "Members read messages" on public.messages for select to authenticated using (public.is_conversation_member(conversation_id));
drop policy if exists "Members send messages" on public.messages;
create policy "Members send messages" on public.messages for insert to authenticated with check (sender_id=(select auth.uid()) and public.is_conversation_member(conversation_id) and (shared_page_id is null or exists(select 1 from public.pages p where p.id=shared_page_id and p.status='published')));

-- Recipient account identifiers are not exposed as public page metadata.
notify pgrst,'reload schema';
