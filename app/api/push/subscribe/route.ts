import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const schema = z.object({
  endpoint: z.string().url().max(2048).refine(value => value.startsWith('https://'), 'Only HTTPS endpoints are allowed'),
  keys: z.object({ p256dh: z.string().min(20).max(256), auth: z.string().min(10).max(256) })
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Войдите в аккаунт, чтобы включить уведомления.' }, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Некорректный запрос.' }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Браузер передал некорректную подписку.' }, { status: 400 });
  const { endpoint, keys } = parsed.data;
  const { error } = await supabase.from('push_subscriptions').upsert({
    user_id: user.id, endpoint, p256dh: keys.p256dh, auth: keys.auth,
    user_agent: request.headers.get('user-agent')?.slice(0, 500) ?? null, updated_at: new Date().toISOString()
  }, { onConflict: 'endpoint' });
  if (error) return NextResponse.json({ error: 'Не удалось сохранить настройки уведомлений.' }, { status: 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Требуется вход.' }, { status: 401 });
  let body: { endpoint?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Некорректный запрос.' }, { status: 400 }); }
  if (!body.endpoint || !body.endpoint.startsWith('https://')) return NextResponse.json({ error: 'Некорректный endpoint.' }, { status: 400 });
  const { error } = await supabase.from('push_subscriptions').delete().eq('user_id', user.id).eq('endpoint', body.endpoint);
  if (error) return NextResponse.json({ error: 'Не удалось отключить уведомления.' }, { status: 400 });
  return NextResponse.json({ ok: true });
}
