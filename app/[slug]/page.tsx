import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import GuestWishForm from '@/components/guest-wish-form';
import type { Wish } from '@/lib/types';
export const dynamic = 'force-dynamic';
export default async function PublicGreeting({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: page } = await supabase.from('pages').select('id,slug,occasion,recipient_name,title,message,cover_path,status').eq('slug', slug).eq('status','published').maybeSingle();
  if (!page) notFound();
  const { data: wishes } = await supabase.from('wishes').select('id,author_name,content,created_at').eq('page_id',page.id).eq('status','approved').order('created_at',{ascending:true});
  const cover = page.cover_path ? supabase.storage.from('covers').getPublicUrl(page.cover_path).data.publicUrl : null;
  return <main className="public-shell"><header className="public-nav"><a className="brand" href="/">поздрав<span>ляем</span><i>✳</i></a><span>ТЁПЛЫЕ СЛОВА В ОДНОМ МЕСТЕ</span></header><section className="public-hero" style={cover?{backgroundImage:`linear-gradient(180deg,#17251a30,#17251a88),url('${cover}')`}:{}}><div className="public-hero-content"><p className="eyebrow">{page.occasion.toUpperCase()}</p><h1>{page.title}</h1><p className="recipient-line">Для {page.recipient_name}</p></div></section><article className="greeting-message"><p className="eyebrow">ОТ ВСЕГО СЕРДЦА</p><p>{page.message}</p></article><section className="approved-section"><div className="public-section-head"><p className="eyebrow">СОБРАНО С ЛЮБОВЬЮ</p><h2>Пожелания близких</h2><p className="muted">Только тёплые слова, одобренные организатором.</p></div>{wishes?.length?<div className="public-wishes">{(wishes as Pick<Wish,'id'|'author_name'|'content'|'created_at'>[]).map(w=><article className="public-wish" key={w.id}><span className="wish-quote">“</span><p>{w.content}</p><strong>{w.author_name}</strong></article>)}</div>:<p className="empty-public">Пока здесь нет опубликованных пожеланий. Вы можете стать первым.</p>}</section><section className="guest-section"><div><p className="eyebrow">ВАШ ХОД</p><h2>Оставьте несколько<br/>тёплых слов</h2><p className="muted">Ваше пожелание сначала увидит организатор. После одобрения оно появится на этой странице.</p></div><GuestWishForm slug={slug}/></section><footer className="public-footer">С любовью, «Поздравляем!»</footer></main>;
}
