import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Требуется вход.' }, { status: 401 });
  const [{ data, error }, { count }] = await Promise.all([
    supabase.from('notifications').select('id,type,title,body,href,created_at,read_at,actor_id').eq('user_id', user.id).order('created_at', { ascending: false }).limit(60),
    supabase.from('notifications').select('*', { count: 'exact', head: true }).eq('user_id', user.id).is('read_at', null)
  ]);
  if (error) return NextResponse.json({ error: 'Не удалось загрузить уведомления.' }, { status: 500 });
  return NextResponse.json({ notifications: data ?? [], unread: count ?? 0 });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Требуется вход.' }, { status: 401 });
  let body: { id?: string; all?: boolean };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Некорректный запрос.' }, { status: 400 }); }
  let query = supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', user.id).is('read_at', null);
  if (body.id) query = query.eq('id', body.id);
  const { error } = await query;
  if (error) return NextResponse.json({ error: 'Не удалось обновить уведомление.' }, { status: 400 });
  return NextResponse.json({ ok: true });
}
