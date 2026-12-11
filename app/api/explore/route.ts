import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const PAGE_SIZE = 12;
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawOffset = Number(url.searchParams.get('offset') || 0);
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.min(10000, Math.floor(rawOffset))) : 0;
  const supabase = await createClient();
  const { data: pages, error } = await supabase.from('pages')
    .select('id,slug,title,occasion,recipient_name,cover_path,media_path,media_type,view_count,like_count,created_at,owner_id')
    .eq('status','published').order('created_at',{ascending:false})
    .range(offset, offset + PAGE_SIZE);
  if (error) return NextResponse.json({ error: 'Не удалось загрузить ленту.' }, { status: 500 });
  const rows = pages ?? [];
  const visible = rows.slice(0, PAGE_SIZE);
  const ownerIds = [...new Set(visible.map(page => page.owner_id))];
  const { data: profiles } = ownerIds.length
    ? await supabase.from('profiles').select('user_id,display_name,bio,avatar_path').in('user_id', ownerIds)
    : { data: [] };
  const profileMap = new Map((profiles ?? []).map(profile => [profile.user_id, profile]));
  const items = visible.map(page => {
    const profile = profileMap.get(page.owner_id);
    return {
      id: page.id, slug: page.slug, ownerId: page.owner_id, title: page.title,
      occasion: page.occasion, recipientName: page.recipient_name,
      coverUrl: page.cover_path ? supabase.storage.from('covers').getPublicUrl(page.cover_path).data.publicUrl : null,\n      mediaUrl: page.media_path ? supabase.storage.from('media').getPublicUrl(page.media_path).data.publicUrl : null,\n      mediaType: page.media_type || null,
      views: Number(page.view_count) || 0, likes: Number(page.like_count) || 0,
      createdAt: page.created_at, organizer: profile?.display_name || 'Организатор',
      bio: profile?.bio || '',
      avatarUrl: profile?.avatar_path ? supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl : null
    };
  });
  return NextResponse.json({ items, hasMore: rows.length > PAGE_SIZE });
}