import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import NotificationsBell from '@/components/notifications-bell';
import ProfileActivityTabs from '@/components/profile-activity-tabs';
export const dynamic='force-dynamic';
export default async function ProfilePage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect('/login');
 const [{data:profile},{count:followers},{count:following},{data:access}]=await Promise.all([
  supabase.from('profiles').select('display_name,bio,avatar_path,saved_public').eq('user_id',user.id).maybeSingle(),
  supabase.from('follows').select('*',{count:'exact',head:true}).eq('following_id',user.id),
  supabase.from('follows').select('*',{count:'exact',head:true}).eq('follower_id',user.id),
  supabase.rpc('get_my_access_status')
 ]);
 const avatarUrl=profile?.avatar_path?supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl:null;
 const displayName=profile?.display_name||String(user.user_metadata?.display_name||'Пользователь');
 return <main className="app-shell profile-shell">
  <header className="topbar">
   <Link className="brand" href="/explore">WWishes<i>✳</i></Link>
   <nav className="top-actions profile-top-actions" aria-label="Действия профиля">
    <NotificationsBell />
    <Link className="topbar-avatar" href={'/u/'+user.id} aria-label="Открыть публичный профиль">{avatarUrl?<img src={avatarUrl} alt=""/>:<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>}</Link>
    {access?.is_admin&&<Link className="button secondary compact" href="/admin">Админ-панель</Link>}
    <Link className="profile-menu-button" href="/settings" aria-label="Открыть настройки сайта" title="Настройки сайта"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></Link>
   </nav>
  </header>
  <section className="profile-intro">
   <Link href="/explore" className="profile-page-back" aria-label="Назад к ленте"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg><span>Назад</span></Link>
   <p className="eyebrow">ВАША СТРАНИЦА</p><h1>Мой профиль</h1>
   <p className="muted">Ваша страница и информация о вас.</p>
  </section>
  <section className="profile-overview-card">
   <div className="profile-overview-avatar">{avatarUrl?<img src={avatarUrl} alt=""/>:<span>{displayName.slice(0,1).toUpperCase()}</span>}</div>
   <div className="profile-overview-copy"><h2>{displayName}</h2><p>{profile?.bio?.trim()||'Добавьте пару слов о себе, чтобы другие пользователи могли узнать вас лучше.'}</p><span>{user.email}</span></div>
   <Link className="button primary compact" href="/profile/edit">Редактировать профиль</Link>
  </section>
  <section className="own-follow-stats"><div><strong>{followers??0}</strong><span>Подписчиков</span></div><div><strong>{following??0}</strong><span>Подписок</span></div><Link className="button secondary compact" href={'/u/'+user.id}>Открыть публичный профиль</Link></section>
  <ProfileActivityTabs userId={user.id} isOwner savedPublic={Boolean(profile?.saved_public)}/>
 </main>;
}
