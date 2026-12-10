'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';

type ActivityPage={id:string;slug:string|null;title:string;occasion:string;recipient_name:string;cover_path:string|null;created_at:string;owner_id:string};
type ActivityRow={id:string;created_at:string;pages:ActivityPage|ActivityPage[]};
const tabs=[{id:'posts',label:'Публикации'},{id:'like',label:'Отметки «Нравится»'},{id:'repost',label:'Репосты'},{id:'save',label:'Избранное'}] as const;
export default function ProfileActivityTabs({userId,isOwner,savedPublic}:{userId:string;isOwner:boolean;savedPublic:boolean}){
 const [tab,setTab]=useState<'posts'|'like'|'repost'|'save'>('posts');
 const [items,setItems]=useState<ActivityRow[]>([]);const [loading,setLoading]=useState(false);const [privateList,setPrivateList]=useState(false);const [error,setError]=useState('');
 useEffect(()=>{if(tab==='posts')return;let active=true;setLoading(true);setError('');fetch('/api/profile/activity?userId='+encodeURIComponent(userId)+'&type='+tab,{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Не удалось загрузить список.');if(active){setItems(d.items||[]);setPrivateList(Boolean(d.private));}}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Ошибка загрузки.');}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[tab,userId]);
 const pageOf=(row:ActivityRow)=>Array.isArray(row.pages)?row.pages[0]:row.pages;
 return <section className="profile-activity">
  <nav className="profile-activity-tabs" aria-label="Разделы публикаций профиля">{tabs.map(t=><button type="button" key={t.id} className={tab===t.id?'active':''} onClick={()=>setTab(t.id)}>{t.id==='posts'?'▦':t.id==='like'?'♡':t.id==='repost'?'⇄':'▣'}<span>{t.label}</span></button>)}</nav>
  {tab==='posts'?<div className="profile-activity-empty"><h3>Ваши публикации</h3><p>Здесь будут отображаться опубликованные поздравления.</p><Link className="button secondary compact" href="/dashboard">Создать публикацию</Link></div>:loading?<p className="profile-activity-empty">Загружаю список…</p>:privateList?<div className="profile-activity-empty"><h3>Избранное скрыто</h3><p>Владелец профиля сделал этот список конфиденциальным.</p></div>:error?<p className="profile-activity-empty" role="alert">{error}</p>:items.length?<div className="profile-activity-grid">{items.map(row=>{const page=pageOf(row);if(!page?.slug)return null;return <Link className="profile-activity-card" href={'/'+page.slug} key={row.id}><span className="profile-activity-cover">{page.cover_path?'✳':'WW'}</span><strong>{page.title}</strong><small>{page.occasion} · {new Date(page.created_at).toLocaleDateString('ru-RU')}</small></Link>;})}</div>:<div className="profile-activity-empty"><h3>{tab==='like'?'Пока нет понравившихся публикаций':tab==='repost'?'Пока нет репостов':'Пока нет избранного'}</h3><p>Когда здесь появятся публикации, они будут собраны в этом разделе.</p></div>}
 </section>;
}