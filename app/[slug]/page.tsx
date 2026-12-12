import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import GuestWishForm from '@/components/guest-wish-form';
import Engagement from '@/components/engagement';
import type { Wish } from '@/lib/types';
export const dynamic = 'force-dynamic';
export default async function PublicGreeting({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: page } = await supabase.from('pages').select('id,slug,occasion,recipient_name,recipient_user_id,title,message,cover_path,background_path,background_color,text_color,font_family,celebration_effect,media_path,media_type,view_count,like_count,status').eq('slug', slug).eq('status','published').maybeSingle();
  if (!page) notFound();
  const [recipientResult, wishesResult] = await Promise.all([
    page.recipient_user_id
      ? supabase.from('profiles').select('user_id,display_name').eq('user_id', page.recipient_user_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from('wishes').select('id,author_name,content,created_at')
      .eq('page_id',page.id).eq('status','approved').order('created_at',{ascending:true}).limit(150),
  ]);
  const recipientProfile = recipientResult.data;
  const wishes = wishesResult.data;
  const cover = page.cover_path ? supabase.storage.from('covers').getPublicUrl(page.cover_path).data.publicUrl : null;
  const pageBackground = page.background_path ? supabase.storage.from('covers').getPublicUrl(page.background_path).data.publicUrl : null;
  const media = page.media_path ? supabase.storage.from('media').getPublicUrl(page.media_path).data.publicUrl : null;
  const effect = page.celebration_effect || 'none';
  const fontClass = 'greeting-font-' + (page.font_family || 'serif');
  return <main className="public-shell public-greeting-page" style={{backgroundColor:page.background_color||"#f7f3e9",color:page.text_color||"#26352b",...(pageBackground?{backgroundImage:`linear-gradient(#0002,#0002),url("${pageBackground}")`}:{})}}><header className="public-nav"><a className="brand" href="/explore">WWishes<i>✳</i></a><a className="nav-link" href="/explore">Смотреть публичные публикации ↗</a></header><section className={`public-hero ${fontClass} celebration-effect-${effect}`} data-effect={effect} style={{backgroundColor:"transparent",color:page.text_color||"#26352b",...(cover?{backgroundImage:`linear-gradient(180deg,#17251a18,#17251a70),url("${cover}")`}:{})}}>{media && page.media_type==='image/gif' && <img className="public-hero-animation" src={media} alt="" aria-hidden="true"/>}{media && page.media_type?.startsWith('video/') && <video className="public-hero-animation" src={media} autoPlay muted loop playsInline preload="metadata" aria-hidden="true"/>}{effect!=='none' && <div className="celebration-particles" aria-hidden="true">{Array.from({length:18},(_,i)=><span key={i} style={{'--particle-index':i} as React.CSSProperties}/>)}</div>}<div className="public-hero-content"><p className="eyebrow">{page.occasion.toUpperCase()}</p><h1>{page.title}</h1><p className="recipient-line">Для {page.recipient_name}</p>{recipientProfile && <a className="tagged-recipient" href={'/u/'+recipientProfile.user_id}>@{recipientProfile.display_name || page.recipient_name}</a>}</div></section><article className={`greeting-message ${fontClass}`} style={{backgroundColor:"transparent",color:page.text_color||"#26352b"}}><p className="eyebrow">ОТ ВСЕГО СЕРДЦА</p><p>{page.message}</p><Engagement slug={slug} initialViews={Number(page.view_count)||0} initialLikes={Number(page.like_count)||0}/></article><section className="approved-section"><div className="public-section-head"><p className="eyebrow">СОБРАНО С ЛЮБОВЬЮ</p><h2>Комментарии близких</h2><p className="muted">Тёплые слова, которые видят все гости.</p></div>{wishes?.length?<div className="public-wishes">{(wishes as Pick<Wish,'id'|'author_name'|'content'|'created_at'>[]).map(w=><article className="public-wish" key={w.id}><span className="wish-quote">“</span><p>{w.content}</p><strong>{w.author_name}</strong><time>{new Date(w.created_at).toLocaleDateString('ru-RU')}</time></article>)}</div>:<p className="empty-public">Пока комментариев нет. Станьте первым, кто оставит тёплые слова.</p>}</section><section className="guest-section"><div><p className="eyebrow">ВАШ ХОД</p><h2>Оставьте несколько<br/>тёплых слов</h2><p className="muted">Комментарий появится на странице сразу после отправки.</p></div><GuestWishForm slug={slug}/></section><footer className="public-footer">С любовью, WWishes</footer></main>;
}
