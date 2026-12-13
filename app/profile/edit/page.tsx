import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import ProfileClient from '@/components/profile-client';
export const dynamic='force-dynamic';
export default async function EditProfilePage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect('/login?next=/profile/edit');
 const {data:profile}=await supabase.from('profiles').select('display_name,bio,avatar_path').eq('user_id',user.id).maybeSingle();
 const avatarUrl=profile?.avatar_path?supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl:null;
 return <><header className="topbar settings-topbar"><Link className="brand" href="/profile">WWishes<i>✳</i></Link><Link className="button secondary compact" href="/settings">Настройки</Link></header><ProfileClient email={user.email??''} userId={user.id} initialName={profile?.display_name||String(user.user_metadata?.display_name||'')} initialBio={profile?.bio||''} initialAvatar={avatarUrl} initialAvatarPath={profile?.avatar_path||null}/></>;
}
