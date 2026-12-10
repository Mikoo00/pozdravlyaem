import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import FollowButton from '@/components/follow-button';
import ProfileActivityTabs from '@/components/profile-activity-tabs';

export const dynamic = 'force-dynamic';
export default async function PublicProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [{ data: profile }, { data: pages }, { count: followers }, { count: following }, { data: followRow }] = await Promise.all([
    supabase.from('profiles').select('user_id,display_name,bio,avatar_path,saved_public').eq('user_id', id).maybeSingle(),
    supabase.from('pages').select('id,slug,title,occasion,recipient_name,cover_path,created_at,view_count,like_count').eq('owner_id', id).eq('status', 'published').order('created_at', { ascending: false }),
    supabase.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', id),
    supabase.from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', id),
    user ? supabase.from('follows').select('following_id').eq('follower_id', user.id).eq('following_id', id).maybeSingle() : Promise.resolve({data:null})
  ]);
  if (!profile) notFound();
  const avatar = profile.avatar_path ? supabase.storage.from('avatars').getPublicUrl(profile.avatar_path).data.publicUrl : null;
  return <main className="app-shell public-profile-shell">
    <header className="topbar"><Link className="brand" href="/explore">WWishes<i>✳</i></Link><nav className="top-actions"><Link className="nav-link" href="/explore">К ленте</Link></nav></header>
    <section className="public-profile-head">
      <div className="public-profile-avatar">{avatar ? <img src={avatar} alt={'Аватар '+profile.display_name}/> : <span>{profile.display_name.slice(0,1).toUpperCase() || '✳'}</span>}</div>
      <div className="public-profile-info"><p className="eyebrow">ПУБЛИЧНЫЙ ПРОФИЛЬ</p><h1>{profile.display_name || 'Автор WWishes'}</h1>{profile.bio && <p className="muted">{profile.bio}</p>}<div className="public-profile-stats"><span><strong>{pages?.length ?? 0}</strong> публикаций</span><span><strong>{followers ?? 0}</strong> подписчиков</span><span><strong>{following ?? 0}</strong> подписок</span></div>{user?.id !== id && <FollowButton targetUserId={id} isAuthenticated={Boolean(user)} initialFollowing={Boolean(followRow)} initialFollowers={followers ?? 0}/>}</div>
    </section>
    <section className="explore-content"><div className="explore-heading"><div><p className="eyebrow">АВТОРСКАЯ ЛЕНТА</p><h2>Публикации автора</h2></div></div>
      {pages?.length ? <div className="explore-grid">{pages.map(page => {
        const cover = page.cover_path ? supabase.storage.from('covers').getPublicUrl(page.cover_path).data.publicUrl : null;
        return <article className="explore-card" key={page.id}><Link href={'/'+page.slug} className="explore-cover" style={cover ? {backgroundImage:"linear-gradient(180deg,#17251a00,#17251a55),url('"+cover+"')"} : {}}>{!cover && <span>✳</span>}<small>{page.occasion}</small></Link><div className="explore-card-body"><Link href={'/'+page.slug} className="explore-title"><h3>{page.title}</h3></Link><p className="muted">Для {page.recipient_name}</p><div className="explore-meta"><span>♡ {Number(page.like_count)||0}</span><span>◉ {Number(page.view_count)||0}</span><span>{new Date(page.created_at).toLocaleDateString('ru-RU')}</span></div></div></article>;
      })}</div> : <div className="empty-state"><h3>Пока нет публикаций</h3><p>Автор ещё не поделился публичными поздравлениями.</p></div>}
    </section>
    <ProfileActivityTabs userId={id} isOwner={user?.id===id} savedPublic={Boolean(profile.saved_public)}/>\n    <footer className="footer">WWishes · Тёплые слова объединяют.</footer>
  </main>;
}