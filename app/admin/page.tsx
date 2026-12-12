import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import AdminModerationClient from '@/components/admin-moderation-client';
import './admin.css';
export const dynamic = 'force-dynamic';
export default async function AdminPage() {
 const supabase=await createClient(); const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect('/login');
 const {data:access,error}=await supabase.rpc('get_my_access_status');
 if(error||!access?.is_admin)redirect('/explore');
 if(access.is_banned)redirect('/suspended');
 return <main className="app-shell admin-shell"><header className="topbar"><Link className="brand" href="/explore">WWishes<i>✳</i></Link><div className="admin-top-links">{access.is_super_admin&&<Link className="admin-back" href="/admin/management">Главное управление →</Link>}<Link className="admin-back" href="/profile">← В профиль</Link></div></header><section className="admin-heading"><p className="eyebrow">WWISHES · CONTROL CENTER</p><h1>Панель модерации</h1><p>Проверка жалоб, защита участников и история ограничений.</p></section><AdminModerationClient /></main>;
}
