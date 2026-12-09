'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';

type Item = {
  id:string; slug:string|null; ownerId:string; title:string; occasion:string; recipientName:string;
  coverUrl:string|null; views:number; likes:number; createdAt:string; organizer:string; bio:string; avatarUrl:string|null;
};

export default function ExploreClient({items:initialItems,initialHasMore,isAuthenticated}:{items:Item[];initialHasMore:boolean;isAuthenticated:boolean}) {
  const [items,setItems]=useState(initialItems);
  const [query,setQuery]=useState('');
  const [sort,setSort]=useState<'new'|'popular'>('new');
  const [hasMore,setHasMore]=useState(initialHasMore);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [saved,setSaved]=useState<string[]>([]);
  const [shareMessage,setShareMessage]=useState('');
  const sentinel=useRef<HTMLDivElement|null>(null);
  const searchRef=useRef<HTMLInputElement|null>(null);

  useEffect(()=>{
    try { setSaved(JSON.parse(localStorage.getItem('wwishes_saved_posts')||'[]') as string[]); } catch { setSaved([]); }
  },[]);

  const loadMore=useCallback(async()=>{
    if(loading||!hasMore)return;
    setLoading(true);setError('');
    try {
      const response=await fetch('/api/explore?offset='+items.length,{cache:'no-store'});
      if(!response.ok)throw new Error('Не удалось загрузить следующие публикации.');
      const result=await response.json() as {items:Item[];hasMore:boolean};
      setItems(current=>{const ids=new Set(current.map(item=>item.id));return [...current,...result.items.filter(item=>!ids.has(item.id))];});
      setHasMore(result.hasMore);
    } catch(e) { setError(e instanceof Error?e.message:'Ошибка загрузки.'); }
    finally { setLoading(false); }
  },[hasMore,items.length,loading]);

  useEffect(()=>{
    const node=sentinel.current;if(!node||!hasMore)return;
    const observer=new IntersectionObserver(entries=>{if(entries[0]?.isIntersecting)void loadMore();},{rootMargin:'500px'});
    observer.observe(node);return()=>observer.disconnect();
  },[hasMore,loadMore]);

  const filtered=useMemo(()=>items.filter(p=>[p.title,p.occasion,p.recipientName,p.organizer].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>sort==='popular'?(b.likes-a.likes||b.views-a.views):new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime()),[items,query,sort]);
  const authors=useMemo(()=>Array.from(new Map(items.map(item=>[item.ownerId,item])).values()).slice(0,12),[items]);

  function toggleSaved(id:string) {
    setSaved(current=>{
      const next=current.includes(id)?current.filter(value=>value!==id):[...current,id];
      localStorage.setItem('wwishes_saved_posts',JSON.stringify(next));return next;
    });
  }

  async function sharePost(item:Item) {
    const url=window.location.origin+'/'+item.slug;
    try {
      if(navigator.share) await navigator.share({title:item.title,text:'Посмотри это поздравление на WWishes',url});
      else { await navigator.clipboard.writeText(url);setShareMessage('Ссылка скопирована');window.setTimeout(()=>setShareMessage(''),2200); }
    } catch { /* Пользователь мог закрыть системное окно отправки. */ }
  }

  return <div className="social-layout">
    <aside className="social-sidebar" aria-label="Основная навигация">
      <Link href="/explore" className="social-brand">WWishes<span>✳</span></Link>
      <Link className="social-nav-item active" href="/explore"><span>⌂</span>Лента</Link>
      <button className="social-nav-item" onClick={()=>searchRef.current?.focus()}><span>⌕</span>Поиск</button>
      <Link className="social-nav-item" href="/dashboard"><span>＋</span>Создать</Link>
      <Link className="social-nav-item" href={isAuthenticated?'/profile':'/login'}><span>◉</span>Профиль</Link>
      <div className="social-sidebar-note">Тёплые слова объединяют.</div>
    </aside>

    <main className="social-main">
      <header className="social-mobile-header"><Link href="/explore" className="social-brand">WWishes<span>✳</span></Link><Link href={isAuthenticated?'/profile':'/login'} className="social-header-avatar">◉</Link></header>

      <section className="social-stories" aria-label="Авторы публичных поздравлений">
        <div className="social-section-label"><strong>Авторы сообщества</strong><span>Открывайте их страницы</span></div>
        <div className="social-story-list">
          {authors.map(author=><Link href={'/u/'+author.ownerId} className="social-story" key={author.ownerId}>
            <span className="social-story-ring">{author.avatarUrl?<img src={author.avatarUrl} alt=""/>:<span>{author.organizer.slice(0,1).toUpperCase()}</span>}</span>
            <small>{author.organizer}</small>
          </Link>)}
        </div>
      </section>

      <section className="social-feed" aria-label="Публичная лента">
        <div className="social-feed-heading">
          <div><p className="eyebrow">СООБЩЕСТВО WWISHES</p><h1>Лента</h1></div>
          <Link className="button primary compact" href={isAuthenticated?'/dashboard':'/login'}>＋ Создать</Link>
        </div>
        <label className="social-search"><span>⌕</span><input ref={searchRef} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Поиск публикаций и авторов"/></label>
        <div className="social-feed-filters"><button className={sort==='new'?'selected':''} onClick={()=>setSort('new')}>Для вас · новые</button><button className={sort==='popular'?'selected':''} onClick={()=>setSort('popular')}>Популярные</button><span>{items.length}{hasMore?'+':''} публикаций</span></div>

        {filtered.length ? <div className="social-post-list">{filtered.map(post=><article className="social-post" key={post.id}>
          <div className="social-post-author">
            <Link href={'/u/'+post.ownerId} className="social-post-avatar">{post.avatarUrl?<img src={post.avatarUrl} alt=""/>:<span>{post.organizer.slice(0,1).toUpperCase()}</span>}</Link>
            <div className="social-post-author-copy"><Link href={'/u/'+post.ownerId}><strong>{post.organizer}</strong></Link><small>{post.occasion} · {new Date(post.createdAt).toLocaleDateString('ru-RU')}</small></div>
            <Link className="social-more" href={'/u/'+post.ownerId} aria-label="Открыть профиль автора">•••</Link>
          </div>
          <Link href={'/'+post.slug} className={'social-post-media'+(post.coverUrl?' has-cover':'')} style={post.coverUrl?{backgroundImage:"linear-gradient(180deg,#00000008,#00000036),url('"+post.coverUrl+"')"}:{}}>
            {!post.coverUrl&&<span className="social-post-decoration">✳</span>}
            <span className="social-post-media-title">{post.title}</span>
            <span className="social-post-media-recipient">Для {post.recipientName}</span>
          </Link>
          <div className="social-post-actions">
            <div className="social-post-action-group">
              <span className="post-action-like" aria-label={post.likes+' отметок нравится'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 8.8 2.3Z"/></svg><b>{post.likes}</b></span>
              <Link href={'/'+post.slug+'#comments'} title="Открыть комментарии" aria-label="Комментарии"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-9.5A7.5 7.5 0 0 1 10.5 4h2A7.5 7.5 0 0 1 20 11.5Z"/></svg></Link>
              <button onClick={()=>void sharePost(post)} title="Поделиться" aria-label="Поделиться"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg></button>
            </div>
            <button className={saved.includes(post.id)?'saved':''} onClick={()=>toggleSaved(post.id)} title={saved.includes(post.id)?'Убрать из сохранённого':'Сохранить публикацию'} aria-label={saved.includes(post.id)?'Убрать из сохранённого':'Сохранить публикацию'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.8h12a1 1 0 0 1 1 1V21l-7-4-7 4V4.8a1 1 0 0 1 1-1Z"/></svg></button>
          </div>
          <div className="social-post-caption"><Link href={'/'+post.slug}><strong>{post.title}</strong></Link> · {post.occasion}. Поздравление для {post.recipientName}.</div>
          <div className="social-post-bottom"><Link href={'/'+post.slug}>Открыть публикацию и комментарии</Link><span>◉ {post.views} просмотров</span></div>
        </article>)}</div> : <div className="empty-state"><span>✳</span><h3>{items.length?'Ничего не найдено':'Пока нет публикаций'}</h3><p>{items.length?'Попробуйте изменить поисковый запрос.':'Публичные поздравления появятся здесь, когда авторы поделятся ими с сообществом.'}</p>{query&&<button className="button secondary" onClick={()=>setQuery('')}>Сбросить поиск</button>}</div>}

        {hasMore&&<div ref={sentinel} className="feed-sentinel" aria-hidden="true"/>}
        {loading&&<p className="feed-status" role="status">Загружаю публикации…</p>}
        {error&&<div className="feed-status" role="alert">{error} <button className="text-button" onClick={()=>void loadMore()}>Повторить</button></div>}
        {!hasMore&&items.length>0&&<p className="feed-status">Вы посмотрели все публикации.</p>}
      </section>
      {shareMessage&&<div className="social-toast" role="status">{shareMessage}</div>}
    </main>

    <aside className="social-rightbar">
      <div className="social-profile-shortcut"><span className="social-profile-icon">✳</span><div><strong>WWishes</strong><small>Праздники, которыми хочется делиться</small></div></div>
      <div className="social-side-card"><strong>Начните делиться</strong><p>Создайте поздравление, откройте его для сообщества и соберите добрые слова.</p><Link className="button primary compact" href={isAuthenticated?'/dashboard':'/login'}>Создать публикацию</Link></div>
      <p className="social-side-legal">WWishes · Тёплые слова объединяют.</p>
    </aside>

    <nav className="social-bottom-nav" aria-label="Мобильная навигация">
      <Link href="/explore" aria-label="Лента" className="active">⌂</Link>
      <button onClick={()=>searchRef.current?.focus()} aria-label="Поиск">⌕</button>
      <Link href={isAuthenticated?'/dashboard':'/login'} aria-label="Создать">＋</Link>
      <Link href={isAuthenticated?'/profile':'/login'} aria-label="Профиль">◉</Link>
    </nav>
  </div>;
}
