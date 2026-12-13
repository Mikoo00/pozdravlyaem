import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import PushSettings from '@/components/push-settings';
export const dynamic='force-dynamic';
export default async function PushNotificationSettingsPage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect('/login?next=/settings/notifications');
 return <main className="app-shell settings-shell">
  <header className="settings-page-header"><Link href="/settings" className="settings-back">‹</Link><div><p className="eyebrow">НАСТРОЙКИ</p><h1>Push-уведомления</h1></div></header>
  <p className="settings-page-description">Управляйте уведомлениями о подписчиках, комментариях и отметках «Нравится», даже когда WWishes закрыт.</p>
  <PushSettings/>
 </main>;
}
