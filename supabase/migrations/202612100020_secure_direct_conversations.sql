-- Secure direct conversations: participants are added only through an atomic RPC.
drop policy if exists "Authenticated create conversations" on public.conversations;
drop policy if exists "Users join conversations as themselves" on public.conversation_members;
create or replace function public.create_direct_conversation(p_recipient_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_id uuid;
begin
  if v_me is null then raise exception 'Требуется вход.'; end if;
  if p_recipient_id is null or p_recipient_id = v_me then raise exception 'Выберите другого пользователя.'; end if;
  if not exists(select 1 from auth.users u where u.id=p_recipient_id) then raise exception 'Пользователь не найден.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(least(v_me::text,p_recipient_id::text)||':'||greatest(v_me::text,p_recipient_id::text),0));
  select c.id into v_id
  from public.conversations c
  join public.conversation_members a on a.conversation_id=c.id and a.user_id=v_me
  join public.conversation_members b on b.conversation_id=c.id and b.user_id=p_recipient_id
  where (select count(*) from public.conversation_members x where x.conversation_id=c.id)=2
  limit 1;
  if v_id is null then
    insert into public.conversations default values returning id into v_id;
    insert into public.conversation_members(conversation_id,user_id) values(v_id,v_me),(v_id,p_recipient_id);
  end if;
  return v_id;
end;
$$;
revoke all on function public.create_direct_conversation(uuid) from public,anon;
grant execute on function public.create_direct_conversation(uuid) to authenticated;

create or replace function public.touch_conversation_after_message()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  update public.conversations set updated_at=now(),last_message_at=new.created_at where id=new.conversation_id;
  return new;
end;
$$;
drop trigger if exists messages_touch_conversation on public.messages;
create trigger messages_touch_conversation after insert on public.messages
for each row execute function public.touch_conversation_after_message();
