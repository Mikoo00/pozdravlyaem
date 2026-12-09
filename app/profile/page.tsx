import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import ProfileClient from '@/components/profile-client';
export const dynamic='force-dynamic';
export default async function ProfilePage(){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect('/login');
 const {data:profile}=await supabase.from('profiles').select('display_name,bio,avatar_path').eq('user_id',user.id).maybeSingle();
 const avatarUrl=profile?.avatar_path?supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl:null;
 return <main className="app-shell profile-shell"><header className="topbar"><Link className="brand" href="/">WWishes<i>✳</i></Link><nav className="top-actions profile-top-actions" aria-label="Разделы сайта"><Link className="nav-link nav-pill" href="/explore"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg><span>Публикации</span></Link><Link className="nav-link nav-pill" href="/dashboard"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20v-1.5A4.5 4.5 0 0 1 8.5 14h7a4.5 4.5 0 0 1 4.5 4.5V20"/><circle cx="12" cy="7" r="4"/></svg><span>Кабинет</span></Link><Link className="topbar-avatar" href="/profile" aria-label="Мой профиль">{avatarUrl?<img src={avatarUrl} alt=""/>:<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>}</Link></nav></header><section className="profile-intro"><p className="eyebrow">ВАША СТРАНИЦА</p><h1>Профиль и настройки</h1><p className="muted">Управляйте публичным профилем, внешним видом и языком сайта.</p></section><ProfileClient email={user.email??''} userId={user.id} initialName={profile?.display_name||String(user.user_metadata?.display_name||'')} initialBio={profile?.bio||''} initialAvatar={avatarUrl} initialAvatarPath={profile?.avatar_path||null}/></main>;
}
