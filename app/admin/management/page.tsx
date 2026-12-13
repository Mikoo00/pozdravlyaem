import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import SuperAdminControlClient from '@/components/superadmin-control-client';
import '../admin.css';
export const dynamic='force-dynamic';
export default async function AdminManagementPage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect('/login');
 const {data:access,error}=await supabase.rpc('get_my_access_status');
 if(error||!access?.is_super_admin)redirect('/admin');
 if(access.is_banned)redirect('/suspended');
 return <main className="app-shell admin-shell superadmin-shell">
  <header className="topbar"><Link className="brand" href="/explore">WWishes<i>✳</i></Link><Link className="admin-back" href="/admin">← К модерации</Link></header>
  <section className="admin-heading"><p className="eyebrow">WWISHES · OWNER CONTROL</p><h1>Панель главного администратора</h1><p>Управление командой, параметрами сайта и рекламными объявлениями.</p></section>
  <SuperAdminControlClient/>
 </main>;
}
