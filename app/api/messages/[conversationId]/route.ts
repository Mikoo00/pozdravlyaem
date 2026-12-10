import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request, context: { params: Promise<{ conversationId: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Требуется вход.' }, { status: 401 });
  const { conversationId } = await context.params;
  const { data, error } = await supabase.from('messages')
    .select('id,sender_id,content,shared_page_id,created_at').eq('conversation_id', conversationId)
    .order('created_at', { ascending: true }).limit(300);
  if (error) return NextResponse.json({ error: 'Не удалось загрузить сообщения.' }, { status: 403 });
  const pageIds = [...new Set((data ?? []).flatMap(m => m.shared_page_id ? [m.shared_page_id] : []))];
  const { data: pages } = pageIds.length ? await supabase.from('pages')
    .select('id,slug,title,occasion,recipient_name,cover_path').in('id', pageIds) : { data: [] };
  const pageMap = new Map((pages ?? []).map(p => [p.id, p]));
  return NextResponse.json({ messages: (data ?? []).map(m => ({ ...m, mine: m.sender_id === user.id,
    sharedPage: m.shared_page_id ? pageMap.get(m.shared_page_id) ?? null : null })) });
}

export async function POST(request: Request, context: { params: Promise<{ conversationId: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Требуется вход.' }, { status: 401 });
  const { conversationId } = await context.params;
  let body: { content?: string; sharedPageId?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Некорректный запрос.' }, { status: 400 }); }
  const content = body.content?.trim() ?? '';
  if (content.length > 4000 || (!content && !body.sharedPageId)) return NextResponse.json({ error: 'Введите сообщение или выберите поздравление.' }, { status: 400 });
  const { data, error } = await supabase.from('messages').insert({
    conversation_id: conversationId, sender_id: user.id, content, shared_page_id: body.sharedPageId || null
  }).select('id,sender_id,content,shared_page_id,created_at').single();
  if (error) return NextResponse.json({ error: 'Не удалось отправить сообщение. Проверьте доступ к чату и публикации.' }, { status: 403 });
  return NextResponse.json({ message: { ...data, mine: true } });
}
