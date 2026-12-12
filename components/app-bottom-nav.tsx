'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

function Icon({name}:{name:'home'|'search'|'plus'|'profile'|'messages'}) {
  const common={width:25,height:25,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round' as const,strokeLinejoin:'round' as const,'aria-hidden':true as const};
  if(name==='home')return <svg {...common}><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg>;
  if(name==='search')return <svg {...common}><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></svg>;
  if(name==='plus')return <svg {...common} strokeWidth={1.7}><path d="M12 5v14M5 12h14"/></svg>;
  if(name==='messages')return <svg {...common}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9a2.5 2.5 0 0 1-2.5 2.5H10l-5 4v-4.2A2.5 2.5 0 0 1 4 14.5z"/><path d="M8 8h8M8 12h5"/></svg>;
  return <svg {...common}><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>;
}
export default function AppBottomNav({isAuthenticated=false}:{isAuthenticated?:boolean}) {
 const pathname=usePathname();
 const router=useRouter();
 const [signedIn,setSignedIn]=useState(isAuthenticated);
 useEffect(()=>{
   const supabase=createClient();
   let mounted=true;
   supabase.auth.getUser().then(({data})=>{if(mounted)setSignedIn(Boolean(data.user));});
   const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>setSignedIn(Boolean(session?.user)));
   return ()=>{mounted=false;subscription.unsubscribe();};
 },[]);
 const profileHref=signedIn?'/profile':'/login';
 const createHref=signedIn?'/dashboard':'/login';
 const messagesHref=signedIn?'/messages':'/login';
 const active=(href:string)=>href==='/explore'?(pathname==='/explore'||pathname==='/'):href==='/profile'?pathname==='/profile':false;
 return <nav className="app-bottom-nav" aria-label="Основная навигация">
  <Link href="/explore" aria-label="Лента" aria-current={active('/explore')?'page':undefined} className={active('/explore')?'active':''}><Icon name="home"/><span className="nav-label">Лента</span></Link>
  <Link href="/explore?search=1" aria-label="Поиск" onClick={event=>{event.preventDefault();if(pathname==="/explore")window.dispatchEvent(new Event("wwishes:open-search"));else router.push("/explore?search=1");}}><Icon name="search"/><span className="nav-label">Поиск</span></Link>
  <Link href={createHref} aria-label="Создать публикацию" className="nav-create"><Icon name="plus"/><span className="nav-label">Создать</span></Link>
  <Link href={messagesHref} aria-label="Сообщения" aria-current={pathname.startsWith('/messages')?'page':undefined} className={pathname.startsWith('/messages')?'active':''}><Icon name="messages"/><span className="nav-label">Чаты</span></Link>
  <Link href={profileHref} aria-label="Мой профиль" aria-current={active('/profile')?'page':undefined} className={active('/profile')?'active':''}><Icon name="profile"/><span className="nav-label">Профиль</span></Link>
 </nav>;
}
