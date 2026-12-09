'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
type Item={id:string;slug:string|null;ownerId:string;title:string;occasion:string;recipientName:string;coverUrl:string|null;views:number;likes:number;createdAt:string;organizer:string;bio:string;avatarUrl:string|null};
export default function ExploreClient({items:initialItems,initialHasMore}:{items:Item[];initialHasMore:boolean}){
 const [items,setItems]=useState(initialItems);const [query,setQuery]=useState('');const [sort,setSort]=useState<'new'|'popular'>('new');
 const [hasMore,setHasMore]=useState(initialHasMore);const [loading,setLoading]=useState(false);const [error,setError]=useState('');
 const sentinel=useRef<HTMLDivElement|null>(null);
 const loadMore=useCallback(async()=>{
  if(loading||!hasMore)return;
  setLoading(true);setError('');
  try{
   const response=await fetch('/api/explore?offset='+items.length,{cache:'no-store'});
   if(!response.ok)throw new Error('Не удалось загрузить следующие публикации.');
   const result=await response.json() as {items:Item[];hasMore:boolean};
   setItems(current=>{const ids=new Set(current.map(item=>item.id));return [...current,...result.items.filter(item=>!ids.has(item.id))]});
   setHasMore(result.hasMore);
  }catch(e){setError(e instanceof Error?e.message:'Ошибка загрузки.');}
  finally{setLoading(false);}
 },[hasMore,items.length,loading]);
 useEffect(()=>{
  const node=sentinel.current;if(!node||!hasMore)return;
  const observer=new IntersectionObserver(entries=>{if(entries[0]?.isIntersecting)void loadMore()},{rootMargin:'500px'});
  observer.observe(node);return()=>observer.disconnect();
 },[hasMore,loadMore]);
 const filtered=useMemo(()=>items.filter(p=>[p.title,p.occasion,p.recipientName,p.organizer].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>sort==='popular'?(b.likes-a.likes||b.views-a.views):new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime()),[items,query,sort]);
 return <section className="explore-content">
  <div className="explore-heading"><div><p className="eyebrow">ОТКРЫТАЯ ЛЕНТА</p><h2>Публичные публикации</h2><p className="muted">Истории и поздравления, которыми поделились организаторы.</p></div><span className="result-count">{items.length}{hasMore?'+':''} публикаций загружено</span></div>
  <div className="explore-controls"><label className="search-field"><span>⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Найти по названию, поводу или автору…"/></label><div className="filters"><button className={sort==='new'?'selected':''} onClick={()=>setSort('new')}>Сначала новые</button><button className={sort==='popular'?'selected':''} onClick={()=>setSort('popular')}>Популярные</button></div></div>
  {filtered.length?<div className="explore-grid">{filtered.map(p=><article className="explore-card" key={p.id}><Link href={'/'+p.slug} className="explore-cover" style={p.coverUrl?{backgroundImage:"linear-gradient(180deg,#17251a00,#17251a55),url('"+p.coverUrl+"')"}:{}}>{!p.coverUrl&&<span>✳</span>}<small>{p.occasion}</small></Link><div className="explore-card-body"><Link href={'/'+p.slug} className="explore-title"><h3>{p.title}</h3></Link><p className="muted">Для {p.recipientName}</p><Link href={'/u/'+p.ownerId} className="explore-author" aria-label={'Открыть профиль автора '+p.organizer}>{p.avatarUrl?<img src={p.avatarUrl} alt=""/>:<span className="avatar-fallback">{p.organizer.slice(0,1).toUpperCase()}</span>}<div><strong>{p.organizer}</strong>{p.bio&&<small>{p.bio}</small>}</div></Link><div className="explore-meta"><span>♡ {p.likes}</span><span>◉ {p.views}</span><span>{new Date(p.createdAt).toLocaleDateString('ru-RU')}</span></div></div></article>)}</div>:<div className="empty-state"><span>✳</span><h3>{items.length?'Ничего не найдено':'Пока нет публичных публикаций'}</h3><p>{items.length?'Попробуйте изменить поисковый запрос.':'Когда организаторы откроют доступ к своим поздравлениям, они появятся здесь.'}</p>{query&&<button className="button secondary" onClick={()=>setQuery('')}>Сбросить поиск</button>}</div>}
  {hasMore&&<div ref={sentinel} className="feed-sentinel" aria-hidden="true"/>}
  {loading&&<p className="feed-status" role="status">Загружаю публикации…</p>}
  {error&&<div className="feed-status" role="alert">{error} <button className="text-button" onClick={()=>void loadMore()}>Повторить</button></div>}
  {!hasMore&&items.length>0&&<p className="feed-status">Вы посмотрели все публикации.</p>}
 </section>;
}