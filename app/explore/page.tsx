import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import ExploreClient from '@/components/explore-client';
export const dynamic = 'force-dynamic';
const PAGE_SIZE = 12;
export default async function ExplorePage() {
  const supabase = await createClient();
  const [{ data: pages }, { data: { user } }, { data: activeAds }, { data: announcement }] = await Promise.all([
    supabase.from('pages').select('id,slug,title,occasion,recipient_name,cover_path,media_path,media_type,view_count,like_count,created_at,owner_id').eq('status','published').order('created_at',{ascending:false}).range(0,PAGE_SIZE-1),
    supabase.auth.getUser(),
    supabase.from('active_site_ads').select('id,title,body,image_url,target_url').limit(5),
    supabase.from('site_public_announcement').select('announcement').maybeSingle()
  ]);
  const [{ data: currentProfile }, { data: members }, { data: followedRows }] = await Promise.all([
    user ? supabase.from('profiles').select('avatar_path').eq('user_id', user.id).maybeSingle() : Promise.resolve({ data: null }),
    (user ? supabase.from('profiles').select('user_id,display_name,bio,avatar_path').neq('user_id', user.id) : supabase.from('profiles').select('user_id,display_name,bio,avatar_path,updated_at'))
      .order('user_id', { ascending: true }).limit(12),
    user ? supabase.from('follows').select('following_id').eq('follower_id', user.id) : Promise.resolve({ data: [] })
  ]);
  const currentAvatarUrl = currentProfile?.avatar_path ? supabase.storage.from('avatars').getPublicUrl(currentProfile.avatar_path).data.publicUrl : null;
  const followedIds = new Set((followedRows ?? []).map(row => row.following_id));
  const memberIds = (members ?? []).map(member => member.user_id);
  const ownerIds = [...new Set((pages ?? []).map(p => p.owner_id))];
  const [followerCountsResult, profilesResult] = await Promise.all([
    memberIds.length
      ? supabase.rpc('get_public_follower_counts', { p_user_ids: memberIds })
      : Promise.resolve({ data: [] }),
    ownerIds.length
      ? supabase.from('profiles').select('user_id,display_name,bio,avatar_path').in('user_id',ownerIds)
      : Promise.resolve({ data: [] })
  ]);
  const followerCountRows = (followerCountsResult.data ?? []) as Array<{ user_id: string; follower_count: number | string }>;
  const followerCounts = new Map<string, number>(followerCountRows.map((row) => [row.user_id, Number(row.follower_count) || 0]));
  const recommendedMembers = (members ?? []).map(member => ({
    id: member.user_id,
    name: member.display_name || 'Автор WWishes',
    avatarUrl: member.avatar_path ? supabase.storage.from('avatars').getPublicUrl(member.avatar_path).data.publicUrl : null,
    followers: followerCounts.get(member.user_id) ?? 0,
    following: followedIds.has(member.user_id)
  }));
  const profiles = profilesResult.data;
  const profileMap = new Map((profiles ?? []).map(p => [p.user_id,p]));
  const items = (pages ?? []).map(p => {
    const profile = profileMap.get(p.owner_id);
    return {
      id:p.id, slug:p.slug, ownerId:p.owner_id, title:p.title, occasion:p.occasion, recipientName:p.recipient_name,
      coverUrl:p.cover_path ? supabase.storage.from('covers').getPublicUrl(p.cover_path).data.publicUrl : null,
      mediaUrl:p.media_path ? supabase.storage.from('media').getPublicUrl(p.media_path).data.publicUrl : null,
      mediaType:p.media_type || null,
      views:Number(p.view_count)||0, likes:Number(p.like_count)||0, createdAt:p.created_at,
      organizer:profile?.display_name || 'Организатор', bio:profile?.bio || '',
      avatarUrl:profile?.avatar_path ? supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl : null
    };
  });
  return <main className="app-shell explore-shell">
    <ExploreClient items={items} announcement={announcement?.announcement || ''} ads={(activeAds ?? []).map(ad => ({id:ad.id,title:ad.title,body:ad.body,imageUrl:ad.image_url,targetUrl:ad.target_url}))} initialHasMore={(pages ?? []).length===PAGE_SIZE} isAuthenticated={Boolean(user)} currentAvatarUrl={currentAvatarUrl} members={recommendedMembers}/>
  </main>;
}
