import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Требуется вход.' }, { status: 401 });
  const { data: memberships, error } = await supabase.from('conversation_members')
    .select('conversation_id,last_read_at').eq('user_id', user.id);
  if (error) return NextResponse.json({ error: 'Не удалось загрузить чаты.' }, { status: 500 });
  const ids = (memberships ?? []).map(m => m.conversation_id);
  if (!ids.length) return NextResponse.json({ conversations: [] });
  const { data: conversations } = await supabase.from('conversations')
    .select('id,last_message_at').in('id', ids).order('last_message_at', { ascending: false });
  const { data: peers } = await supabase.from('conversation_members')
    .select('conversation_id,user_id').in('conversation_id', ids).neq('user_id', user.id);
  const peerIds = [...new Set((peers ?? []).map(p => p.user_id))];
  const { data: profiles } = peerIds.length ? await supabase.from('profiles')
    .select('user_id,display_name,avatar_path').in('user_id', peerIds) : { data: [] };
  const profileMap = new Map((profiles ?? []).map(p => [p.user_id, p]));
  const { data: messages } = await supabase.from('messages')
    .select('conversation_id,content,created_at,sender_id,shared_page_id')
    .in('conversation_id', ids).order('created_at', { ascending: false }).limit(200);
  const latest = new Map<string, typeof messages extends (infer T)[] | null ? T : never>();
  for (const message of messages ?? []) if (!latest.has(message.conversation_id)) latest.set(message.conversation_id, message);
  return NextResponse.json({ conversations: (conversations ?? []).map(c => {
    const peer = (peers ?? []).find(p => p.conversation_id === c.id);
    const profile = peer ? profileMap.get(peer.user_id) : null;
    const message = latest.get(c.id);
    return { id: c.id, userId: peer?.user_id, name: profile?.display_name || 'Участник',
      avatarUrl: profile?.avatar_path ? supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl : null,
      lastMessage: message?.shared_page_id ? 'Поделился поздравлением' : message?.content || 'Начните общение',
      lastMessageAt: message?.created_at || c.last_message_at };
  }) });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Требуется вход.' }, { status: 401 });
  let body: { recipientId?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Некорректный запрос.' }, { status: 400 }); }
  if (!body.recipientId) return NextResponse.json({ error: 'Выберите пользователя.' }, { status: 400 });
  const { data, error } = await supabase.rpc('create_direct_conversation', { p_recipient_id: body.recipientId });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ conversationId: data });
}
