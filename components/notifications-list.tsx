'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

type Notice = { id:string; type:'follow'|'comment'|'like'; title:string; body:string; href:string; created_at:string; read_at:string|null };
export default function NotificationsList({ initial }: { initial: Notice[] }) {
  const [items,setItems] = useState(initial);
  const [busy,setBusy] = useState(false);
  async function markRead(id?:string) {
    setBusy(true);
    try {
      const response = await fetch('/api/notifications',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(id?{id}:{all:true})});
      if (!response.ok) throw new Error();
      const now = new Date().toISOString();
      setItems(current => current.map(item => !id || item.id===id ? {...item,read_at:now} : item));
    } finally { setBusy(false); }
  }
  useEffect(() => {
    const refresh = () => fetch('/api/notifications',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{if(data?.notifications)setItems(data.notifications);}).catch(()=>{});
    const timer=window.setInterval(refresh,30000);
    return()=>window.clearInterval(timer);
  },[]);
  return <section className="notifications-list">
    <div className="notifications-list-head"><p>{items.filter(item=>!item.read_at).length} непрочитанных</p><button type="button" onClick={()=>void markRead()} disabled={busy||!items.some(item=>!item.read_at)}>Прочитать все</button></div>
    {items.length ? items.map(item=><Link href={item.href} key={item.id} className={item.read_at?'notification-item':'notification-item unread'} onClick={()=>{if(!item.read_at)void markRead(item.id);}}>
      <span className={'notification-type '+item.type}>{item.type==='follow'?'↗':item.type==='comment'?'▤':'♥'}</span>
      <span className="notification-copy"><strong>{item.title}</strong><span>{item.body}</span><small>{new Date(item.created_at).toLocaleString('ru-RU',{dateStyle:'medium',timeStyle:'short'})}</small></span>
      {!item.read_at&&<i aria-label="Не прочитано"/>}
    </Link>) : <div className="notifications-empty"><span>✳</span><h2>Пока тихо</h2><p>Здесь появятся уведомления о новых подписчиках, комментариях и лайках.</p></div>}
  </section>;
}
