import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Требуется вход.' }, { status: 401 });
  const query = new URL(request.url).searchParams.get('q')?.trim() ?? '';
  if (query.length < 2) return NextResponse.json({ users: [] });
  const { data, error } = await supabase.from('profiles')
    .select('user_id,display_name,avatar_path')
    .ilike('display_name', '%' + query.replace(/[,%()]/g, '') + '%')
    .neq('user_id', user.id).limit(10);
  if (error) return NextResponse.json({ error: 'Не удалось найти пользователей.' }, { status: 500 });
  return NextResponse.json({ users: (data ?? []).map(p => ({
    id: p.user_id, name: p.display_name || 'Участник',
    avatarUrl: p.avatar_path ? supabase.storage.from('avatars').getPublicUrl(p.avatar_path).data.publicUrl : null
  })) });
}
