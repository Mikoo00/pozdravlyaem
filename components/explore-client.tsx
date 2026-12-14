'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import FollowButton from '@/components/follow-button';
import NotificationsBell from '@/components/notifications-bell';
import ReportDialog from '@/components/report-dialog';
import { createClient } from '@/lib/supabase/client';

type FeedComment = {id:string;author_name:string;content:string;created_at:string;parent_wish_id:string|null;likes:number;liked:boolean};

type Member = {id:string;name:string;avatarUrl:string|null;followers:number;following:boolean};
type SponsoredAd = {id:string;title:string;body:string;imageUrl:string|null;targetUrl:string|null};

type Item = {
  id:string; slug:string|null; ownerId:string; title:string; occasion:string; recipientName:string;
  coverUrl:string|null; mediaUrl:string|null; mediaType:string|null; views:number; likes:number; createdAt:string; organizer:string; bio:string; avatarUrl:string|null;
};


function NavIcon({name,accent=false}:{name:'home'|'search'|'plus'|'messages'|'profile'|'bell';accent?:boolean}){
  const common={viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round' as const,strokeLinejoin:'round' as const,'aria-hidden':true as const};
  return <span className={'social-nav-icon'+(accent?' accent':'')}><svg {...common}>
    {name==='home'&&<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>}
    {name==='search'&&<><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></>}
    {name==='plus'&&<path d="M12 5v14M5 12h14"/>}
    {name==='messages'&&<><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9a2.5 2.5 0 0 1-2.5 2.5H10l-5 4v-4.2A2.5 2.5 0 0 1 4 14.5z"/><path d="M8 8h8M8 12h5"/></>}
    {name==='profile'&&<><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></>}
    {name==='bell'&&<><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></>}
  </svg></span>;
}

export default function ExploreClient({items:initialItems,ads=[],announcement='',initialHasMore,isAuthenticated,currentAvatarUrl,members}:{items:Item[];ads?:SponsoredAd[];announcement?:string;initialHasMore:boolean;isAuthenticated:boolean;currentAvatarUrl:string|null;members:Member[]}) {
  const [items,setItems]=useState(initialItems);
  const [query,setQuery]=useState('');
  const [sort,setSort]=useState<'new'|'popular'|'following'>('new');
  const [followingIds,setFollowingIds]=useState<string[]>(()=>members.filter(member=>member.following).map(member=>member.id));
  const [hasMore,setHasMore]=useState(initialHasMore);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [saved,setSaved]=useState<string[]>([]);
  const [shareMessage,setShareMessage]=useState('');
  const [reportMessage,setReportMessage]=useState('');
  const [reportTarget,setReportTarget]=useState<Item|null>(null);
  const [reportSending,setReportSending]=useState(false);
  const [searchOpen,setSearchOpen]=useState(false);
  const [likedById,setLikedById]=useState<Record<string,boolean>>({});
  const [likesById,setLikesById]=useState<Record<string,number>>({});
  const [commentsPost,setCommentsPost]=useState<Item|null>(null);
  const [comments,setComments]=useState<FeedComment[]>([]);
  const [replyTo,setReplyTo]=useState<string|null>(null);
  const [visibleReplies,setVisibleReplies]=useState<Record<string,boolean>>({});
  const [commentName,setCommentName]=useState('');
  const [commentText,setCommentText]=useState('');
  const [commentsLoading,setCommentsLoading]=useState(false);
  const [commentSending,setCommentSending]=useState(false);
  const [commentError,setCommentError]=useState('');
  const commentsListRef=useRef<HTMLDivElement|null>(null);
  const requestedLikeIds=useRef(new Set<string>());
  const sentinel=useRef<HTMLDivElement|null>(null);
  const searchRef=useRef<HTMLInputElement|null>(null);

  useEffect(()=>{
    try { setSaved(JSON.parse(localStorage.getItem('wwishes_saved_posts')||'[]') as string[]); } catch { setSaved([]); }
  },[]);

  useEffect(()=>{
    if(!commentsPost)return;
    const previous=document.body.style.overflow;
    document.body.style.overflow='hidden';
    const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape')setCommentsPost(null);};
    window.addEventListener('keydown',onKey);
    return()=>{document.body.style.overflow=previous;window.removeEventListener('keydown',onKey);};
  },[commentsPost]);

  useEffect(()=>{
    const openSearch=()=>{setSearchOpen(true);window.setTimeout(()=>searchRef.current?.focus(),80);};
    window.addEventListener('wwishes:open-search',openSearch);
    if(new URLSearchParams(window.location.search).get('search')==='1')openSearch();
    return()=>window.removeEventListener('wwishes:open-search',openSearch);
  },[]);

  useEffect(()=>{
    const pending=items.filter(item=>item.slug&&!requestedLikeIds.current.has(item.id));
    if(!pending.length)return;
    pending.forEach(item=>requestedLikeIds.current.add(item.id));
    const slugs=pending.map(item=>item.slug).filter((slug):slug is string=>Boolean(slug));
    void (async()=>{
      try{
        const response=await fetch('/api/engagement',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'states',slugs})});
        const data=await response.json();
        if(!response.ok)throw new Error(data.error||'Не удалось получить состояние отметок.');
        const statesBySlug=new Map<string,{liked:boolean;likes:number}>(
          (data.states||[]).map((state:{slug:string;liked:boolean;likes:number})=>[state.slug,{liked:Boolean(state.liked),likes:Number(state.likes)||0}] as const)
        );
        const likeStates:Record<string,boolean>={};
        const likeCounts:Record<string,number>={};
        for(const item of pending){
          const state=item.slug?statesBySlug.get(item.slug):undefined;
          if(!state){requestedLikeIds.current.delete(item.id);continue;}
          likeStates[item.id]=state.liked;
          likeCounts[item.id]=state.likes;
        }
        if(Object.keys(likeStates).length){
          setLikedById(current=>({...current,...likeStates}));
          setLikesById(current=>({...current,...likeCounts}));
        }
      }catch{
        pending.forEach(item=>requestedLikeIds.current.delete(item.id));
      }
    })();
  },[items]);

  async function toggleLike(item:Item){
    if(!item.slug)return;
    try{const r=await fetch('/api/engagement',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug:item.slug,action:'like'})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Не удалось изменить отметку.');setLikedById(v=>({...v,[item.id]:Boolean(d.liked)}));setLikesById(v=>({...v,[item.id]:Number(d.likes)||0}));if(isAuthenticated){await fetch('/api/profile/activity',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'like',pageId:item.id,active:Boolean(d.liked)})});}}catch(e){setError(e instanceof Error?e.message:'Не удалось поставить лайк.');}
  }

  async function openComments(item:Item){
    if(!item.slug)return;
    setCommentsPost(item);setComments([]);setCommentText('');setCommentError('');setCommentsLoading(true);
    try{const r=await fetch('/api/wishes?slug='+encodeURIComponent(item.slug||''),{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Не удалось загрузить комментарии.');setComments(d.comments||[]);setVisibleReplies({});setReplyTo(null);}catch(e){setCommentError(e instanceof Error?e.message:'Не удалось загрузить комментарии.');}finally{setCommentsLoading(false);}
  }



  async function sendComment(){
    if(!commentsPost||commentSending)return;
    setCommentSending(true);setCommentError('');
    try{const r=await fetch('/api/wishes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug:commentsPost.slug,authorName:commentName.trim()||'Гость',content:commentText,...(replyTo?{parentWishId:replyTo}:{})})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Не удалось отправить комментарий.');setComments(v=>[...v,d.comment].filter(Boolean));if(replyTo)setVisibleReplies(v=>({...v,[replyTo]:true}));setReplyTo(null);setCommentText('');}
    catch(e){setCommentError(e instanceof Error?e.message:'Не удалось отправить комментарий.');}
    finally{setCommentSending(false);}
  }

  async function toggleCommentLike(comment:FeedComment){
    try{const r=await fetch('/api/wishes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'like',wishId:comment.id})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Не удалось поставить лайк.');setComments(v=>v.map(c=>c.id===comment.id?{...c,liked:Boolean(d.liked),likes:Number(d.likes)||0}:c));}catch(e){setCommentError(e instanceof Error?e.message:'Не удалось поставить лайк.');}
  }
  function commentAge(date:string){const seconds=Math.max(0,Math.floor((Date.now()-new Date(date).getTime())/1000));if(seconds<60)return 'только что';if(seconds<3600)return Math.floor(seconds/60)+' мин.';if(seconds<86400)return Math.floor(seconds/3600)+' ч.';if(seconds<604800)return Math.floor(seconds/86400)+' дн.';return new Date(date).toLocaleDateString('ru-RU');}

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

  const filtered=useMemo(()=>items.filter(p=>(sort!=='following'||followingIds.includes(p.ownerId))&&[p.title,p.occasion,p.recipientName,p.organizer].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>sort==='popular'?(b.likes-a.likes||b.views-a.views):new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime()),[items,query,sort,followingIds]);

  async function toggleSaved(id:string) {
    const active=saved.includes(id);
    const next=active?saved.filter(value=>value!==id):[...saved,id];
    setSaved(next);localStorage.setItem('wwishes_saved_posts',JSON.stringify(next));
    if(isAuthenticated){try{await fetch('/api/profile/activity',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save',pageId:id,active:!active})});}catch{setError('Не удалось синхронизировать избранное.');}}
  }

  function reportPost(item:Item) {
    if(!isAuthenticated){setReportMessage('Войдите, чтобы пожаловаться на публикацию.');return;}
    setReportMessage('');
    setReportTarget(item);
  }

  async function uploadReportEvidence(files:File[]):Promise<string[]> {
    const paths:string[]=[];
    const supabase=createClient();
    try{
      for(const file of files){
        const signResponse=await fetch('/api/reports/evidence',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({name:file.name,contentType:file.type,size:file.size})});
        const signed=await signResponse.json().catch(()=>null);
        if(!signResponse.ok||!signed?.path||!signed?.token)throw new Error(signed?.error||`Не удалось подготовить загрузку (HTTP ${signResponse.status}).`);
        const {error}=await supabase.storage.from('report-evidence').uploadToSignedUrl(signed.path,signed.token,file,{contentType:file.type,cacheControl:'3600'});
        if(error)throw new Error(`Не удалось загрузить «${file.name}»: ${error.message}`);
        paths.push(signed.path as string);
      }
      return paths;
    }catch(error){
      if(paths.length)await fetch('/api/reports/evidence',{method:'DELETE',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({paths})}).catch(()=>undefined);
      if(error instanceof TypeError && error.message==='Failed to fetch')throw new Error('Не удалось связаться с хранилищем. Проверьте интернет и повторите попытку. Если включён VPN или блокировщик, временно отключите его.');
      throw error;
    }
  }
  
  async function submitReport(reason:string,details:string,files:File[]) {
    if(!reportTarget||reportSending)return;
    setReportSending(true);setReportMessage('');
    let evidencePaths:string[]=[];
    try {
      evidencePaths=await uploadReportEvidence(files);
      const response=await fetch('/api/reports',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({type:'publication',reportedUserId:reportTarget.ownerId,pageId:reportTarget.id,reason,details,evidencePaths})});
      const data=await response.json().catch(()=>null);
      if(!response.ok)throw new Error(data?.error||`Сервер не принял жалобу (HTTP ${response.status}). Проверьте подключение и попробуйте ещё раз.`);
      if(!data?.ok)throw new Error(data?.error||'Сервер не подтвердил отправку жалобы. Попробуйте ещё раз.');
      evidencePaths=[];
      setReportTarget(null);setReportMessage('Жалоба отправлена модератору. Спасибо, что помогаете сохранять безопасность WWishes.');
      window.setTimeout(()=>setReportMessage(''),5000);
    } catch(e) { if(evidencePaths.length)await fetch('/api/reports/evidence',{method:'DELETE',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({paths:evidencePaths})}).catch(()=>undefined); setReportMessage(e instanceof Error?e.message:'Не удалось отправить жалобу.'); }
    finally { setReportSending(false); }
  }

  async function sharePost(item:Item) {
    const url=window.location.origin+'/'+item.slug;
    try {
      if(navigator.share) await navigator.share({title:item.title,text:'Посмотри это поздравление на WWishes',url});
      else { await navigator.clipboard.writeText(url);setShareMessage('Ссылка скопирована');window.setTimeout(()=>setShareMessage(''),2200); }
    } catch { /* Пользователь мог закрыть системное окно отправки. */ }
  }

  return <div className="social-layout">
    <ReportDialog open={Boolean(reportTarget)} busy={reportSending} error={reportMessage} onClose={()=>setReportTarget(null)} onSubmit={(reason,details,files)=>void submitReport(reason,details,files)}/>
    <aside className="social-sidebar" aria-label="Основная навигация">
      <Link href="/explore" className="social-brand">WWishes<span>✳</span></Link>
      <Link className="social-nav-item active" href="/explore"><NavIcon name="home"/>Лента</Link>
      <button className="social-nav-item" onClick={()=>{setSearchOpen(v=>!v);window.setTimeout(()=>searchRef.current?.focus(),80);}}><NavIcon name="search"/>Поиск</button>
      <Link className="social-nav-item" href={isAuthenticated?'/dashboard':'/login'}><NavIcon name="plus" accent/>Создать</Link>
      {isAuthenticated&&<Link className="social-nav-item" href="/notifications"><NavIcon name="bell"/>Уведомления</Link>}
      <Link className="social-nav-item" href={isAuthenticated?'/messages':'/login'}><NavIcon name="messages"/>Сообщения</Link>
      <Link className="social-nav-item" href={isAuthenticated?'/profile':'/login'}><NavIcon name="profile"/>Профиль</Link>
      <div className="social-sidebar-note">Тёплые слова объединяют.</div>
    </aside>

    <main className="social-main">
      {reportMessage&&<p className="messages-error" role="status">{reportMessage}</p>}
      {announcement.trim()&&<aside className="social-site-announcement" role="status"><span>WWISHES · ОБЪЯВЛЕНИЕ</span><p>{announcement}</p></aside>}
      <header className="social-mobile-header"><Link href="/explore" className="social-brand">WWishes<span>✳</span></Link>{isAuthenticated&&<NotificationsBell />}<Link href={isAuthenticated?'/profile':'/login'} className="social-header-avatar" aria-label={isAuthenticated?'Мой профиль':'Войти'}>{currentAvatarUrl?<img src={currentAvatarUrl} alt="Аватар профиля"/>:<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>}</Link></header>

      <section className="social-stories" aria-label="Рекомендованные аккаунты сообщества">
        <div className="social-section-label"><strong>Авторы сообщества</strong><span>Рекомендуем новых участников</span></div>
        <div className="social-story-list">
          {members.length ? members.map(member=><article className="social-story-card" key={member.id}>
            <Link href={'/u/'+member.id} className="social-story">
              <span className="social-story-ring">{member.avatarUrl?<img src={member.avatarUrl} alt=""/>:<span>{member.name.slice(0,1).toUpperCase()}</span>}</span>
              <small>{member.name}</small>
            </Link>
            <FollowButton targetUserId={member.id} isAuthenticated={isAuthenticated} initialFollowing={member.following} initialFollowers={member.followers} compact onChange={next=>setFollowingIds(current=>next?[...new Set([...current,member.id])]:current.filter(id=>id!==member.id))}/>
          </article>) : <p className="social-members-empty">Пока нет других участников. Пригласите друзей в WWishes!</p>}
        </div>
      </section>

      <section className="social-feed" aria-label="Публичная лента">
        <div className="social-feed-heading">
          <div><p className="eyebrow">СООБЩЕСТВО WWISHES</p><h1>Лента</h1></div>
          <Link className="button primary compact" href={isAuthenticated?'/dashboard':'/login'}>＋ Создать</Link>
        </div>
        {searchOpen&&<div id="feed-search" className="social-search social-search-expanded"><span>⌕</span><input ref={searchRef} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Поиск публикаций и авторов" aria-label="Поиск публикаций и авторов"/><button type="button" onClick={()=>{setSearchOpen(false);setQuery('');}} aria-label="Закрыть поиск">×</button></div>}
        <div className="social-feed-filters"><button className={sort==='new'?'selected':''} onClick={()=>setSort('new')}>Для вас · новые</button><button className={sort==='popular'?'selected':''} onClick={()=>setSort('popular')}>Популярные</button>{isAuthenticated&&<button className={sort==='following'?'selected':''} onClick={()=>setSort('following')}>Подписки</button>}<span>{sort==='following'?filtered.length:items.length}{sort==='following'||hasMore?'+':''} публикаций</span></div>

        {ads.length>0&&<div className="social-sponsored-list" aria-label="Реклама">{ads.map(ad=><article className="social-sponsored-card" key={ad.id}><div className="social-sponsored-label">Реклама · Партнёр WWishes</div>{ad.imageUrl&&<img src={ad.imageUrl} alt="" loading="lazy"/>}<div className="social-sponsored-copy"><strong>{ad.title}</strong>{ad.body&&<p>{ad.body}</p>}{ad.targetUrl&&<a href={ad.targetUrl} target="_blank" rel="noopener noreferrer">Подробнее ↗</a>}</div></article>)}</div>}
        {filtered.length ? <div className="social-post-list">{filtered.map(post=><article className="social-post" key={post.id}>
          <div className="social-post-author">
            <Link href={'/u/'+post.ownerId} className="social-post-avatar">{post.avatarUrl?<img src={post.avatarUrl} alt=""/>:<span>{post.organizer.slice(0,1).toUpperCase()}</span>}</Link>
            <div className="social-post-author-copy"><Link href={'/u/'+post.ownerId}><strong>{post.organizer}</strong></Link><small>{post.occasion} · {new Date(post.createdAt).toLocaleDateString('ru-RU')}</small></div>
          </div>
          <Link href={'/'+post.slug} className={'social-post-media'+(post.coverUrl?' has-cover':'')}>
            {post.mediaUrl && post.mediaType==='image/gif' ? <img className="social-post-cover" src={post.mediaUrl} alt={'Анимированная обложка: '+post.title} loading="lazy" decoding="async"/> : post.mediaUrl && post.mediaType?.startsWith('video/') ? <video className="social-post-cover" src={post.mediaUrl} autoPlay muted loop playsInline preload="metadata" aria-label={'Анимированная обложка: '+post.title}/> : post.coverUrl ? <img className="social-post-cover" src={post.coverUrl} alt={'Обложка публикации: '+post.title} loading="lazy" decoding="async"/> : <span className="social-post-decoration">✳</span>}
            <span className="social-post-media-title">{post.title}</span>
            <span className="social-post-media-recipient">Для {post.recipientName}</span>
          </Link>
          <div className="social-post-actions">
            <div className="social-post-action-group">
              <button type="button" className={'post-action-like'+(likedById[post.id]?' is-liked':'')} onClick={()=>void toggleLike(post)} aria-label={likedById[post.id]?'Убрать отметку нравится':'Поставить отметку нравится'} aria-pressed={Boolean(likedById[post.id])}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 8.8 2.3Z"/></svg><b>{likesById[post.id]??post.likes}</b>
              </button>
              <button type="button" onClick={()=>void openComments(post)} title="Открыть комментарии" aria-label="Комментарии"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-9.5A7.5 7.5 0 0 1 10.5 4h2A7.5 7.5 0 0 1 20 11.5Z"/></svg></button>
              <button onClick={()=>void sharePost(post)} title="Поделиться" aria-label="Поделиться"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg></button>
            </div>
            <button className={saved.includes(post.id)?'saved':''} onClick={()=>toggleSaved(post.id)} title={saved.includes(post.id)?'Убрать из сохранённого':'Сохранить публикацию'} aria-label={saved.includes(post.id)?'Убрать из сохранённого':'Сохранить публикацию'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.8h12a1 1 0 0 1 1 1V21l-7-4-7 4V4.8a1 1 0 0 1 1-1Z"/></svg></button>
          </div>
          <div className="social-post-caption"><Link href={'/'+post.slug}><strong>{post.title}</strong></Link> · {post.occasion}. Поздравление для {post.recipientName}.</div>
          <div className="social-post-bottom"><span>◉ {post.views} просмотров</span><button type="button" className="text-button" onClick={()=>void reportPost(post)}>Пожаловаться</button></div>
        </article>)}</div> : <div className="empty-state"><span>✳</span><h3>{sort==='following'&&!followingIds.length?'Вы пока ни на кого не подписаны':items.length?'Ничего не найдено':'Пока нет публикаций'}</h3><p>{sort==='following'&&!followingIds.length?'Подпишитесь на участников выше — их публикации появятся в этой ленте.':items.length?'Попробуйте изменить поисковый запрос.':'Публичные поздравления появятся здесь, когда авторы поделятся ими с сообществом.'}</p>{query&&<button className="button secondary" onClick={()=>setQuery('')}>Сбросить поиск</button>}</div>}

        {hasMore&&<div ref={sentinel} className="feed-sentinel" aria-hidden="true"/>}
        {loading&&<p className="feed-status" role="status">Загружаю публикации…</p>}
        {error&&<div className="feed-status" role="alert">{error} <button className="text-button" onClick={()=>void loadMore()}>Повторить</button></div>}
        {!hasMore&&items.length>0&&<p className="feed-status">Вы посмотрели все публикации.</p>}
      </section>
      {shareMessage&&<div className="social-toast" role="status">{shareMessage}</div>}
    </main>

    {commentsPost&&typeof document!=="undefined"&&createPortal(<div className="comments-sheet-backdrop" role="presentation" onClick={()=>setCommentsPost(null)}>
      <section className="comments-sheet" role="dialog" aria-modal="true" aria-labelledby="comments-title" onClick={e=>e.stopPropagation()}>
        <div className="comments-sheet-handle" aria-hidden="true"><span/></div>
        <header className="comments-sheet-head"><h2 id="comments-title">Комментарии</h2><button className="comments-close-button" type="button" onClick={()=>setCommentsPost(null)} aria-label="Закрыть комментарии"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
        <div ref={commentsListRef} className="comments-sheet-list" aria-live="polite">
          {commentsLoading?<div className="comments-sheet-skeleton"><i/><i/><i/><i/></div>:comments.filter(c=>!c.parent_wish_id).length?comments.filter(c=>!c.parent_wish_id).map(comment=>{
            const replies=comments.filter(c=>c.parent_wish_id===comment.id);
            return <article className="instagram-comment" key={comment.id}>
              <span className="comments-sheet-avatar">{(comment.author_name||'Г').slice(0,1).toUpperCase()}</span>
              <div className="instagram-comment-body">
                <p><strong>{comment.author_name}</strong> {comment.content}</p>
                <div className="instagram-comment-meta"><time>{commentAge(comment.created_at)}</time><button type="button" onClick={()=>{setReplyTo(comment.id);setCommentText('');}}>Ответить</button>{comment.likes>0&&<span>{comment.likes} отметок «Нравится»</span>}</div>
                {replies.length>0&&<button className="instagram-view-replies" type="button" onClick={()=>setVisibleReplies(v=>({...v,[comment.id]:!v[comment.id]}))}><span/> {visibleReplies[comment.id]?'Скрыть ответы':`Показать ещё ${replies.length} ${replies.length===1?'ответ':replies.length<5?'ответа':'ответов'}`}</button>}
                {visibleReplies[comment.id]&&replies.map(reply=><div className="instagram-reply" key={reply.id}><span className="comments-sheet-avatar small">{(reply.author_name||'Г').slice(0,1).toUpperCase()}</span><div className="instagram-comment-body"><p><strong>{reply.author_name}</strong> {reply.content}</p><div className="instagram-comment-meta"><time>{commentAge(reply.created_at)}</time><button type="button" onClick={()=>{setReplyTo(comment.id);setCommentText('');}}>Ответить</button>{reply.likes>0&&<span>{reply.likes}</span>}</div></div><button type="button" className={'instagram-comment-like'+(reply.liked?' liked':'')} onClick={()=>void toggleCommentLike(reply)} aria-label="Нравится ответ">♥</button></div>)}
              </div>
              <button type="button" className={'instagram-comment-like'+(comment.liked?' liked':'')} onClick={()=>void toggleCommentLike(comment)} aria-label="Нравится комментарий"><span>♥</span><small>{comment.likes||''}</small></button>
            </article>;
          }):<p className="comments-sheet-empty">Пока нет комментариев. Начните разговор первым!</p>}
        </div>
        {commentError&&<p className="comments-sheet-error" role="alert">{commentError}</p>}
        <div className="instagram-reactions" aria-label="Быстрые реакции">{['❤️','🙌','🔥','👏','😢','😍','😮','😂'].map(emoji=><button type="button" key={emoji} onClick={()=>setCommentText(v=>v+emoji)}>{emoji}</button>)}</div>
        <form className="comments-sheet-form instagram-composer" onSubmit={e=>{e.preventDefault();void sendComment();}}>
          {replyTo&&<div className="instagram-replying">Вы отвечаете на комментарий <button type="button" onClick={()=>setReplyTo(null)}>Отмена</button></div>}
          <span className="comments-sheet-avatar composer-avatar">{(commentName.trim()||"Г").slice(0,1).toUpperCase()}</span>
          <div className="instagram-composer-input">
            <textarea value={commentText} onChange={e=>setCommentText(e.target.value)} placeholder={replyTo?"Напишите ответ…":"Напишите комментарий…"} maxLength={1000} aria-label="Текст комментария" rows={2} required/>
            <input className="instagram-name-input" value={commentName} onChange={e=>setCommentName(e.target.value)} placeholder="Ваше имя (необязательно)" maxLength={60} aria-label="Ваше имя (необязательно)"/>
          </div>
          <button type="submit" className="instagram-send" disabled={commentSending||commentText.trim().length<2}>{commentSending?"Отправка…":"Отправить"}</button>
        </form>
      </section>
    </div>,document.body)}


    <aside className="social-rightbar">
      <div className="social-profile-shortcut"><span className="social-profile-icon">✳</span><div><strong>WWishes</strong><small>Праздники, которыми хочется делиться</small></div></div>
      <div className="social-side-card"><strong>Начните делиться</strong><p>Создайте поздравление, откройте его для сообщества и соберите добрые слова.</p><Link className="button primary compact" href={isAuthenticated?'/dashboard':'/login'}>Создать публикацию</Link></div>
      <p className="social-side-legal">WWishes · Тёплые слова объединяют.</p>
    </aside>

  </div>;
}
