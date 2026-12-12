import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import NotificationsList from '@/components/notifications-list';

export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?next=/notifications');
  const { data } = await supabase.from('notifications')
    .select('id,type,title,body,href,created_at,read_at')
    .eq('user_id', user.id).order('created_at', { ascending: false }).limit(60);
  return <main className="app-shell notifications-shell">
    <header className="topbar"><Link className="brand" href="/explore">WWishes<i>✳</i></Link><Link className="button secondary compact" href="/profile">Настройки</Link></header>
    <section className="profile-intro"><p className="eyebrow">ВАШЕ СООБЩЕСТВО</p><h1>Уведомления</h1><p className="muted">Новые подписчики, комментарии и отметки «Нравится».</p></section>
    <NotificationsList initial={data ?? []}/>
  </main>;
}
