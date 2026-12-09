import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import ExploreClient from '@/components/explore-client';
export const dynamic = 'force-dynamic';
const PAGE_SIZE = 12;
export default async function ExplorePage() {
  const supabase = await createClient();
  const [{ data: pages }, { data: { user } }] = await Promise.all([
    supabase.from('pages').select('id,slug,title,occasion,recipient_name,cover_path,view_count,like_count,created_at,owner_id').eq('status','published').order('created_at',{ascending:false}).range(0,PAGE_SIZE-1),
    supabase.auth.getUser()
  ]);
  const [{ data: currentProfile }] = user ? await Promise.all([supabase.from('profiles').select('avatar_path').eq('user_id', user.id).maybeSingle()]) : [{ data: null }];
  const currentAvatarUrl = currentProfile?.avatar_path ? supabase.storage.from('avatars').getPublicUrl(currentProfile.avatar_path).data.publicUrl : null;
  const ownerIds = [...new Set((pages ?? []).map(p => p.owner_id))];
  const { data: profiles } = ownerIds.length
    ? await supabase.from('profiles').select('user_id,display_name,bio,avatar_path').in('user_id',ownerIds)
    : { data: [] };
  const profileMap = new Map((profiles ?? []).map(p => [p.user_id,p]));
  const items = (pages ?? []).map(p => {
    const profile = profileMap.get(p.owner_id);
    return {
      id:p.id, slug:p.slug, ownerId:p.owner_id, title:p.title, occasion:p.occasion, recipientName:p.recipient_name,
      coverUrl:p.cover_path ? supabase.storage.from('covers').getPublicUrl(p.cover_path).data.publicUrl : null,
      views:Number(p.view_count)||0, likes:Number(p.like_count)||0, createdAt:p.created_at,
      organizer:profile?.display_name || 'Организатор', bio:profile?.bio || '',
      avatarUrl:profile?.avatar_path ? supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl : null
    };
  });
  return <main className="app-shell explore-shell">
    <ExploreClient items={items} initialHasMore={(pages ?? []).length===PAGE_SIZE} isAuthenticated={Boolean(user)} currentAvatarUrl={currentAvatarUrl}/>
  </main>;
}
