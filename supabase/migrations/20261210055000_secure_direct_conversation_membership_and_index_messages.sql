-- Harden direct-message membership and cover unindexed message foreign keys.
-- Direct conversations are created only through create_direct_conversation(),
-- which validates auth.uid() and inserts both members atomically.

drop policy if exists "Authenticated create conversations" on public.conversations;
drop policy if exists "Users join conversations as themselves" on public.conversation_members;
drop policy if exists "Users update own membership" on public.conversation_members;

revoke all on public.conversations, public.conversation_members, public.messages from authenticated;
grant select on public.conversations, public.conversation_members to authenticated;
grant select, insert on public.messages to authenticated;

create index if not exists messages_sender_id_idx on public.messages(sender_id);
create index if not exists messages_shared_page_id_idx on public.messages(shared_page_id);

revoke all on function public.touch_conversation_after_message() from public, anon, authenticated;
revoke all on function public.create_direct_conversation(uuid) from public, anon;
grant execute on function public.create_direct_conversation(uuid) to authenticated;
