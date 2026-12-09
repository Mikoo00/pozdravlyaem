'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';

type FeedComment = {id:string;author_name:string;content:string;created_at:string;parent_wish_id:string|null;likes:number;liked:boolean};

type Item = {
  id:string; slug:string|null; ownerId:string; title:string; occasion:string; recipientName:string;
  coverUrl:string|null; views:number; likes:number; createdAt:string; organizer:string; bio:string; avatarUrl:string|null;
};

export default function ExploreClient({items:initialItems,initialHasMore,isAuthenticated,currentAvatarUrl}:{items:Item[];initialHasMore:boolean;isAuthenticated:boolean;currentAvatarUrl:string|null}) {
  const [items,setItems]=useState(initialItems);
  const [query,setQuery]=useState('');
  const [sort,setSort]=useState<'new'|'popular'>('new');
  const [hasMore,setHasMore]=useState(initialHasMore);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [saved,setSaved]=useState<string[]>([]);
  const [shareMessage,setShareMessage]=useState('');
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
  const [commentsExpanded,setCommentsExpanded]=useState(false);
  const sheetTouchY=useRef<number|null>(null);
  const commentsListRef=useRef<HTMLDivElement|null>(null);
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
    let active=true;
    Promise.all(items.filter(item=>item.slug).map(async item=>{
      try{const r=await fetch('/api/engagement',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug:item.slug,action:'state'})});const d=await r.json();if(active&&r.ok){setLikedById(v=>({...v,[item.id]:Boolean(d.liked)}));setLikesById(v=>({...v,[item.id]:Number(d.likes)||0}));}}catch{}
    }));
    return()=>{active=false;};
  },[items]);

  async function toggleLike(item:Item){
    if(!item.slug)return;
    try{const r=await fetch('/api/engagement',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug:item.slug,action:'like'})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Не удалось изменить отметку.');setLikedById(v=>({...v,[item.id]:Boolean(d.liked)}));setLikesById(v=>({...v,[item.id]:Number(d.likes)||0}));}catch(e){setError(e instanceof Error?e.message:'Не удалось поставить лайк.');}
  }

  async function openComments(item:Item){
    if(!item.slug)return;
    setCommentsPost(item);setCommentsExpanded(false);setComments([]);setCommentText('');setCommentError('');setCommentsLoading(true);
    try{const r=await fetch('/api/wishes?slug='+encodeURIComponent(item.slug||''),{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Не удалось загрузить комментарии.');setComments(d.comments||[]);setVisibleReplies({});setReplyTo(null);}catch(e){setCommentError(e instanceof Error?e.message:'Не удалось загрузить комментарии.');}finally{setCommentsLoading(false);}
  }


  useEffect(()=>{
    if(!commentsPost)return;
    const list=commentsListRef.current;
    if(!list)return;
    list.scrollTop=list.scrollHeight;
  },[comments,commentsPost,commentsLoading]);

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
      <button className="social-nav-item" onClick={()=>{setSearchOpen(v=>!v);window.setTimeout(()=>searchRef.current?.focus(),80);}}><span>⌕</span>Поиск</button>
      <Link className="social-nav-item" href="/dashboard"><span>＋</span>Создать</Link>
      <Link className="social-nav-item" href={isAuthenticated?'/profile':'/login'}><span>◉</span>Профиль</Link>
      <div className="social-sidebar-note">Тёплые слова объединяют.</div>
    </aside>

    <main className="social-main">
      <header className="social-mobile-header"><Link href="/explore" className="social-brand">WWishes<span>✳</span></Link><Link href={isAuthenticated?'/profile':'/login'} className="social-header-avatar" aria-label={isAuthenticated?'Мой профиль':'Войти'}>{currentAvatarUrl?<img src={currentAvatarUrl} alt="Аватар профиля"/>:<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>}</Link></header>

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
        {searchOpen&&<div id="feed-search" className="social-search social-search-expanded"><span>⌕</span><input ref={searchRef} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Поиск публикаций и авторов" aria-label="Поиск публикаций и авторов"/><button type="button" onClick={()=>{setSearchOpen(false);setQuery('');}} aria-label="Закрыть поиск">×</button></div>}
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
              <button type="button" className={'post-action-like'+(likedById[post.id]?' is-liked':'')} onClick={()=>void toggleLike(post)} aria-label={likedById[post.id]?'Убрать отметку нравится':'Поставить отметку нравится'} aria-pressed={Boolean(likedById[post.id])}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.7c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 8.8 2.3Z"/></svg><b>{likesById[post.id]??post.likes}</b>
              </button>
              <button type="button" onClick={()=>void openComments(post)} title="Открыть комментарии" aria-label="Комментарии"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-9.5A7.5 7.5 0 0 1 10.5 4h2A7.5 7.5 0 0 1 20 11.5Z"/></svg></button>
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

    {commentsPost&&<div className="comments-sheet-backdrop" role="presentation" onClick={()=>setCommentsPost(null)}>
      <section className={"comments-sheet"+(commentsExpanded?" expanded":"")} role="dialog" aria-modal="true" aria-labelledby="comments-title" onClick={e=>e.stopPropagation()}>
        <div className="comments-sheet-handle" onTouchStart={e=>{sheetTouchY.current=e.touches[0]?.clientY??null;}} onTouchEnd={e=>{if(sheetTouchY.current===null)return;const delta=e.changedTouches[0].clientY-sheetTouchY.current;sheetTouchY.current=null;if(delta < -45)setCommentsExpanded(true);else if(delta > 55){if(commentsExpanded)setCommentsExpanded(false);else setCommentsPost(null);}}} onDoubleClick={()=>setCommentsExpanded(v=>!v)} aria-label="Потяните вверх, чтобы развернуть комментарии"/>
        <header className="comments-sheet-head"><h2 id="comments-title">Комментарии</h2><button type="button" onClick={()=>setCommentsPost(null)} aria-label="Закрыть комментарии">×</button></header>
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
          {replyTo&&<div className="instagram-replying">Ответ на комментарий <button type="button" onClick={()=>setReplyTo(null)}>Отмена</button></div>}
          <span className="comments-sheet-avatar composer-avatar">{(commentName.trim()||'Г').slice(0,1).toUpperCase()}</span>
          <div className="instagram-composer-input"><input value={commentText} onChange={e=>setCommentText(e.target.value)} placeholder={replyTo?'Напишите ответ…':'Оставьте комментарий…'} maxLength={1000} aria-label="Текст комментария" required/><input className="instagram-name-input" value={commentName} onChange={e=>setCommentName(e.target.value)} placeholder="Имя" maxLength={60} aria-label="Ваше имя (необязательно)"/></div>
          <button type="submit" className="instagram-send" disabled={commentSending||commentText.trim().length<2}>{commentSending?'…':'Опубликовать'}</button>
        </form>
      </section>
    </div>}


    <aside className="social-rightbar">
      <div className="social-profile-shortcut"><span className="social-profile-icon">✳</span><div><strong>WWishes</strong><small>Праздники, которыми хочется делиться</small></div></div>
      <div className="social-side-card"><strong>Начните делиться</strong><p>Создайте поздравление, откройте его для сообщества и соберите добрые слова.</p><Link className="button primary compact" href={isAuthenticated?'/dashboard':'/login'}>Создать публикацию</Link></div>
      <p className="social-side-legal">WWishes · Тёплые слова объединяют.</p>
    </aside>

  </div>;
}
