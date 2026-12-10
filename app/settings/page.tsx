import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import SiteSettingsClient from '@/components/site-settings-client';
export const dynamic='force-dynamic';
export default async function SettingsPage(){
 const supabase=await createClient();
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)redirect('/login?next=/settings');
 return <><header className="topbar settings-topbar"><Link className="brand" href="/profile">WWishes<i>✳</i></Link><Link className="button secondary compact" href="/profile">Профиль</Link></header><SiteSettingsClient/></>;
}
