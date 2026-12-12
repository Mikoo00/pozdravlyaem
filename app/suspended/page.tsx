import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
export const dynamic='force-dynamic';
export default async function SuspendedPage(){
 const supabase=await createClient();const {data}=await supabase.rpc('get_my_access_status');
 if(!data?.is_banned)redirect('/explore');
 const until=data?.ban_expires_at?new Date(data.ban_expires_at).toLocaleString('ru-RU'):'Бессрочно';
 return <main className="auth-shell"><section className="auth-card"><p className="eyebrow">WWISHES · ДОСТУП ОГРАНИЧЕН</p><h1>Аккаунт заблокирован</h1><p className="muted">Доступ к сайту временно или постоянно ограничен из-за нарушения правил сообщества.</p><p><b>Срок:</b> {until}</p><p className="muted">Если вы считаете блокировку ошибочной, обратитесь в службу поддержки сайта.</p><Link className="button secondary" href="/login">На страницу входа</Link></section></main>;
}
