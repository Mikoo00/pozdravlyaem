import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import ProfileClient from '@/components/profile-client';
export const dynamic='force-dynamic';
export default async function ProfilePage(){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect('/login');
 const {data:profile}=await supabase.from('profiles').select('display_name,bio,avatar_path').eq('user_id',user.id).maybeSingle();
 const avatarUrl=profile?.avatar_path?supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl:null;
 return <main className="app-shell profile-shell"><header className="topbar"><Link className="brand" href="/">поздрав<span>ляем</span><i>✳</i></Link><nav className="top-actions"><Link className="nav-link" href="/explore">Публичные публикации</Link><Link className="nav-link" href="/dashboard">Кабинет</Link></nav></header><section className="profile-intro"><p className="eyebrow">ВАША СТРАНИЦА</p><h1>Профиль организатора</h1><p className="muted">Расскажите немного о себе — имя и аватар будут видны рядом с вашими публичными публикациями.</p></section><ProfileClient email={user.email??''} userId={user.id} initialName={profile?.display_name||String(user.user_metadata?.display_name||'')} initialBio={profile?.bio||''} initialAvatar={avatarUrl} initialAvatarPath={profile?.avatar_path||null}/></main>;
}
