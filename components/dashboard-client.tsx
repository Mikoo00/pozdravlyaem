'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { EventPage, Wish, PageStatus } from '@/lib/types';

type Recipient = { id: string; name: string; avatarUrl: string | null };
type Draft = { id?: string; recipient_user_id?: string | null; occasion: string; recipient_name: string; title: string; message: string; cover_path: string | null; background_path?: string | null; background_color: string; text_color: string; font_family: 'serif' | 'sans' | 'rounded' | 'elegant'; celebration_effect: 'none' | 'confetti' | 'fireworks' | 'hearts' | 'petals' | 'snow' | 'sparkles'; media_path: string | null; media_type: string | null };
const emptyDraft: Draft = { recipient_user_id: null, occasion: 'День рождения', recipient_name: '', title: '', message: '', cover_path: null, background_path: null, background_color: '#f7f3e9', text_color: '#26352b', font_family: 'serif', celebration_effect: 'none', media_path: null, media_type: null };
const emojis: Record<string, string> = {
  'День рождения':'🎂','Свадьба':'💍','Юбилей':'🌷','Новый год':'🎄','Рождество':'✨',
  'Пасха':'🐣','День святого Валентина':'❤️','23 февраля':'🎖️','8 марта':'🌷',
  'День матери':'💐','День отца':'👔','День семьи':'👨‍👩‍👧‍👦','День учителя':'📚',
  'День знаний':'🎒','Выпускной':'🎓','Новоселье':'🏡','Рождение ребёнка':'🍼',
  'Крещение':'🕊️','Годовщина отношений':'💞','Профессиональный праздник':'🏆','Другое событие':'✨'
};
const OCCASIONS = Object.keys(emojis);

export default function DashboardClient({ email, initialPages, initialWishes }: { email: string; initialPages: EventPage[]; initialWishes: Wish[] }) {
  const [pages, setPages] = useState(initialPages);
  const [wishes, setWishes] = useState(initialWishes);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [file, setFile] = useState<File | null>(null);
  const [backgroundFile, setBackgroundFile] = useState<File | null>(null);
  const [backgroundPreview, setBackgroundPreview] = useState('');
  const [preview, setPreview] = useState('');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<'all' | PageStatus>('all');
  const [tab, setTab] = useState<'pages' | 'comments'>('pages');
  const [toast, setToast] = useState('');
  const [recipientQuery, setRecipientQuery] = useState('');
  const [recipientResults, setRecipientResults] = useState<Recipient[]>([]);
  const [recipientSearching, setRecipientSearching] = useState(false);
  const router = useRouter();
  const supabase = createClient();
  const commentCount = wishes.length;

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);
  useEffect(() => () => {
    if (backgroundPreview) URL.revokeObjectURL(backgroundPreview);
  }, [backgroundPreview]);
  useEffect(() => () => {
    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
  }, [mediaPreview]);
  const filtered = useMemo(() => pages.filter(p => filter === 'all' || p.status === filter), [pages, filter]);
  const wishCountsByPage = useMemo(() => {
    const result = new Map<string, number>();
    for (const wish of wishes) result.set(wish.page_id, (result.get(wish.page_id) ?? 0) + 1);
    return result;
  }, [wishes]);
  const counts = useMemo(() => ({
    all: pages.length,
    published: pages.filter(p => p.status === 'published').length,
    draft: pages.filter(p => p.status === 'draft').length,
    unpublished: pages.filter(p => p.status === 'unpublished').length
  }), [pages]);

  useEffect(() => {
    if (!editing || recipientQuery.trim().length < 2) { setRecipientResults([]); return; }
    let active = true;
    const timer = window.setTimeout(async () => {
      setRecipientSearching(true);
      try {
        const response = await fetch('/api/users/search?q=' + encodeURIComponent(recipientQuery.trim()));
        const data = await response.json();
        if (active && response.ok) setRecipientResults(data.users ?? []);
      } catch { if (active) setRecipientResults([]); }
      finally { if (active) setRecipientSearching(false); }
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [recipientQuery, editing]);

  function flash(message: string) { setToast(message); window.setTimeout(() => setToast(''), 3000); }
  function editPage(page?: EventPage) {
    setDraft(page ? { id: page.id, recipient_user_id: page.recipient_user_id ?? null, occasion: page.occasion, recipient_name: page.recipient_name, title: page.title, message: page.message, cover_path: page.cover_path, media_path: page.media_path, media_type: page.media_type, background_path: page.background_path ?? null, background_color: page.background_color ?? '#f7f3e9', text_color: page.text_color ?? '#26352b', font_family: page.font_family ?? 'serif', celebration_effect: page.celebration_effect ?? 'none' } : emptyDraft);
    setFile(null); setPreview(''); setBackgroundFile(null); setBackgroundPreview(''); setMediaFile(null); setMediaPreview(''); setRecipientQuery(''); setRecipientResults([]); setEditing(true);
  }
  function coverUrl(path: string | null) { return path ? supabase.storage.from('covers').getPublicUrl(path).data.publicUrl : ''; }
  function mediaUrl(path: string | null) { return path ? supabase.storage.from('media').getPublicUrl(path).data.publicUrl : ''; }
  function chooseMedia(next: File | null) { setMediaFile(next); setMediaPreview(next ? URL.createObjectURL(next) : ''); }
  function chooseFile(next: File | null) { setFile(next); setPreview(next ? URL.createObjectURL(next) : ''); }

  async function optimizeCover(source: File): Promise<File> {
    try {
      const bitmap = await createImageBitmap(source);
      const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      if (!context) { bitmap.close(); return source; }
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.82));
      return blob ? new File([blob], 'cover.webp', { type: 'image/webp' }) : source;
    } catch { return source; }
  }

  async function save(publish: boolean) {
    if (!draft.recipient_name.trim() || !draft.title.trim() || !draft.message.trim()) {
      flash('Заполните имя получателя, заголовок и текст.'); return;
    }
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      flash('Выберите JPG, PNG или WebP размером до 5 МБ.'); return;
    }
    if (backgroundFile && (!['image/jpeg', 'image/png', 'image/webp'].includes(backgroundFile.type) || backgroundFile.size > 5 * 1024 * 1024)) { flash('Фон: JPG, PNG или WebP размером до 5 МБ.'); return; }
    if (mediaFile && (!['image/gif', 'video/mp4', 'video/webm'].includes(mediaFile.type) || mediaFile.size > 50 * 1024 * 1024)) { flash('Выберите GIF, MP4 или WebM размером до 50 МБ.'); return; }
    setBusy(true);
    let uploadedPath: string | null = null;
    let uploadedMediaPath: string | null = null;
    let uploadedBackgroundPath: string | null = null;
    try {
      let id = draft.id;
      if (!id) {
        const { data, error } = await supabase.from('pages').insert({
          occasion: draft.occasion, recipient_name: draft.recipient_name.trim(), recipient_user_id: draft.recipient_user_id || null,
          title: draft.title.trim(), message: draft.message.trim(), status: 'draft'
        }).select('id').single();
        if (error) throw error;
        id = data.id;
      }
      if (!id) throw new Error('Не удалось определить идентификатор страницы.');
      let coverPath = draft.cover_path;
      if (file) {
        const form = new FormData();
        form.append('file', await optimizeCover(file));
        form.append('pageId', id);
        const response = await fetch('/api/covers', { method: 'POST', body: form });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Не удалось загрузить обложку.');
        coverPath = result.path;
        uploadedPath = result.path;
      }
      let backgroundPath = draft.background_path ?? null;
      if (backgroundFile) {
        const form = new FormData(); form.append('file', backgroundFile); form.append('pageId', id);
        const response = await fetch('/api/covers', { method: 'POST', body: form });
        const result = await response.json(); if (!response.ok) throw new Error(result.error || 'Не удалось загрузить фон.');
        backgroundPath = result.path; uploadedBackgroundPath = result.path;
      }
      let mediaPath = draft.media_path;
      let mediaType = draft.media_type;
      if (mediaFile) {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Войдите в аккаунт для загрузки медиа.');
        const extension = mediaFile.type === 'image/gif' ? 'gif' : mediaFile.type === 'video/mp4' ? 'mp4' : 'webm';
        const path = user.id + '/' + id + '/' + crypto.randomUUID() + '.' + extension;
        const { data: upload, error: uploadError } = await supabase.storage.from('media').upload(path, mediaFile, { contentType: mediaFile.type, upsert: false });
        if (uploadError) throw uploadError;
        mediaPath = upload.path; mediaType = mediaFile.type as 'image/gif' | 'video/mp4' | 'video/webm'; uploadedMediaPath = upload.path;
      }
      const { error: updateError } = await supabase.from('pages').update({
        occasion: draft.occasion, recipient_name: draft.recipient_name.trim(), recipient_user_id: draft.recipient_user_id || null,
        title: draft.title.trim(), message: draft.message.trim(), cover_path: coverPath, background_path: backgroundPath, background_color: draft.background_color, text_color: draft.text_color, font_family: draft.font_family, celebration_effect: draft.celebration_effect, media_path: mediaPath, media_type: mediaType
      }).eq('id', id);
      if (updateError) throw updateError;
      if (draft.cover_path && draft.cover_path !== coverPath) await supabase.storage.from('covers').remove([draft.cover_path]);
      if (draft.media_path && draft.media_path !== mediaPath) await supabase.storage.from('media').remove([draft.media_path]);
      if (draft.background_path && draft.background_path !== backgroundPath) await supabase.storage.from('covers').remove([draft.background_path]);
      uploadedPath = null; uploadedMediaPath = null; uploadedBackgroundPath = null;
      if (publish) {
        const previous = pages.find(p => p.id === id);
        const slug = previous?.slug || crypto.randomUUID().replaceAll('-', '').slice(0, 14);
        const { error } = await supabase.from('pages').update({ status: 'published', slug }).eq('id', id);
        if (error) throw error;
      }
      const { data: updated, error: readError } = await supabase.from('pages').select('*').eq('id', id).single();
      if (readError) throw readError;
      setPages(prev => prev.some(p => p.id === id) ? prev.map(p => p.id === id ? updated : p) : [updated, ...prev]);
      setEditing(false); setDraft(emptyDraft); setRecipientQuery(''); setRecipientResults([]); setFile(null); setPreview(''); setBackgroundFile(null); setBackgroundPreview(''); setMediaFile(null); setMediaPreview('');
      flash(publish ? 'Страница опубликована!' : 'Черновик сохранён.');
    } catch (error) {
      if (uploadedPath) await supabase.storage.from('covers').remove([uploadedPath]);
      if (uploadedMediaPath) await supabase.storage.from('media').remove([uploadedMediaPath]);
      if (uploadedBackgroundPath) await supabase.storage.from('covers').remove([uploadedBackgroundPath]);
      flash(error instanceof Error ? error.message : 'Не удалось сохранить страницу.');
    } finally { setBusy(false); }
  }

  async function setStatus(page: EventPage, status: PageStatus) {
    const patch: Partial<EventPage> = { status };
    if (status === 'published' && !page.slug) patch.slug = crypto.randomUUID().replaceAll('-', '').slice(0, 14);
    const { data, error } = await supabase.from('pages').update(patch).eq('id', page.id).select('*').single();
    if (error) { flash(error.message); return; }
    setPages(prev => prev.map(p => p.id === page.id ? data : p));
    flash(status === 'published' ? 'Страница опубликована.' : 'Публикация снята.');
  }

  async function deleteComment(wish: Wish) {
    if (!confirm('Удалить этот публичный комментарий?')) return;
    const { error } = await supabase.from('wishes').delete().eq('id', wish.id);
    if (error) { flash(error.message); return; }
    setWishes(prev => prev.filter(w => w.id !== wish.id));
    flash('Комментарий удалён.');
  }

  async function removePage(page: EventPage) {
    if (!confirm('Удалить страницу и все связанные пожелания?')) return;
    const { error } = await supabase.from('pages').delete().eq('id', page.id);
    if (error) { flash(error.message); return; }
    setPages(prev => prev.filter(p => p.id !== page.id));
    setWishes(prev => prev.filter(w => w.page_id !== page.id));
    flash('Страница удалена.');
  }

  async function signOut() { await supabase.auth.signOut(); router.replace('/login'); router.refresh(); }
  function copyLink(page: EventPage) {
    const url = location.origin + '/' + page.slug;
    navigator.clipboard.writeText(url).then(() => flash('Ссылка скопирована.')).catch(() => flash(url));
  }
  const wishPage = (id: string) => pages.find(p => p.id === id);

  return <main className="app-shell">
    <header className="topbar"><a className="brand" href="/">WWishes<i>✳</i></a><nav className="top-actions"><a className="nav-link" href="/explore">Публичные публикации</a><a className="nav-link" href="/messages">Сообщения</a><a className="nav-link" href="/profile">Профиль</a><span className="user-email">{email}</span><button className="button ghost compact" onClick={signOut}>Выйти</button></nav></header>
    <section className="welcome"><div><p className="eyebrow">ВАШ ЛИЧНЫЙ КАБИНЕТ</p><h1>Праздники, которые<br />остаются в памяти.</h1><p className="muted intro">Создавайте страницы событий, приглашайте гостей по одной ссылке и собирайте пожелания в одном месте.</p></div><button className="button primary" onClick={() => editPage()}>＋ Создать страницу</button></section>
    <section className="stats"><article><strong>{counts.all}</strong><span>Всего страниц</span></article><article><strong>{counts.published}</strong><span>Опубликовано</span></article><article><strong>{commentCount}</strong><span>Всего комментариев</span></article></section>
    <nav className="main-tabs"><button className={tab === 'pages' ? 'active' : ''} onClick={() => setTab('pages')}>Мои страницы <span>{pages.length}</span></button><button className={tab === 'comments' ? 'active' : ''} onClick={() => setTab('comments')}>Комментарии <span>{commentCount}</span></button></nav>
    {tab === 'pages' ? <>
      <div className="toolbar"><h2>Мои события</h2><div className="filters">{(['all', 'published', 'draft', 'unpublished'] as const).map(f => <button key={f} className={filter === f ? 'selected' : ''} onClick={() => setFilter(f)}>{f === 'all' ? 'Все' : f === 'published' ? 'Опубликованные' : f === 'draft' ? 'Черновики' : 'Снятые'}</button>)}</div></div>
      <section className="event-grid">{filtered.length ? filtered.map(page => <article className="event-card" key={page.id}>
        <div className="event-cover" style={page.cover_path ? { backgroundImage: "linear-gradient(180deg,#17251a12,#17251a55),url('" + coverUrl(page.cover_path) + "')" } : {}}>{page.media_path && page.media_type === 'image/gif' ? <img className="event-cover-animation" src={mediaUrl(page.media_path)} alt="" /> : page.media_path && page.media_type?.startsWith('video/') ? <video className="event-cover-animation" src={mediaUrl(page.media_path)} autoPlay muted loop playsInline preload="metadata" /> : !page.cover_path && <span className="cover-emoji">{emojis[page.occasion] || '✨'}</span>}<span className={'status ' + page.status}>{page.status === 'published' ? 'Опубликовано' : page.status === 'draft' ? 'Черновик' : 'Снято с публикации'}</span></div>
        <div className="event-content"><p className="eyebrow">{page.occasion}</p><h3>{page.title}</h3><p className="muted">Для {page.recipient_name}</p><div className="card-meta"><span>{wishCountsByPage.get(page.id) ?? 0} комментариев</span><span>◉ {page.view_count ?? 0} · ♡ {page.like_count ?? 0}</span></div>
          <div className="card-actions"><button className="button secondary compact" onClick={() => editPage(page)}>Редактировать</button>{page.status === 'published' ? <><button className="button ghost compact" onClick={() => copyLink(page)}>Копировать ссылку</button><button className="button ghost compact" onClick={() => setStatus(page, 'unpublished')}>Снять</button></> : <button className="button primary compact" onClick={() => setStatus(page, 'published')}>Опубликовать</button>}{page.status !== 'published' && <button className="text-button danger" onClick={() => removePage(page)}>Удалить</button>}</div>
          {page.status === 'published' && <a className="public-link" href={'/' + page.slug} target="_blank" rel="noreferrer">Открыть публичную страницу ↗</a>}
        </div></article>) : <div className="empty-state"><span>✳</span><h3>Здесь пока пусто</h3><p>Создайте первую страницу праздника — это займёт всего пару минут.</p><button className="button primary" onClick={() => editPage()}>Создать страницу</button></div>}</section>
    </> : <section className="moderation-list"><div className="toolbar"><h2>Комментарии гостей</h2><span className="muted">Все сообщения публикуются сразу. При необходимости удаляйте спам.</span></div>
      {wishes.length ? wishes.map(w => <article className="wish-row" key={w.id}><div className="wish-avatar">{w.author_name.slice(0, 1).toUpperCase()}</div><div className="wish-body"><div className="wish-heading"><strong>{w.author_name}</strong><span>{new Date(w.created_at).toLocaleString('ru-RU')}</span></div><p>{w.content}</p><small>Страница: {wishPage(w.page_id)?.title ?? 'Событие'} · {w.status === 'approved' ? 'Опубликован' : w.status === 'rejected' ? 'Скрыт' : 'Ожидает'}</small><div className="wish-actions"><button className="button ghost compact" onClick={() => deleteComment(w)}>Удалить комментарий</button></div></div></article>) : <div className="empty-state"><span>♡</span><h3>Комментариев пока нет</h3><p>Когда гости напишут что-нибудь хорошее, комментарии появятся здесь.</p></div>}
    </section>}
    <footer className="footer">WWishes · Учебный проект · Данные сохраняются на сервере Supabase.</footer>
    {editing && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setEditing(false); }}><section className="editor-modal">
      <div className="modal-head"><div><p className="eyebrow">РЕДАКТОР СОБЫТИЯ</p><h2>{draft.id ? 'Редактировать страницу' : 'Новая страница'}</h2></div><button className="close-button" onClick={() => setEditing(false)}>×</button></div>
      <div className="editor-grid"><label>Повод<select value={draft.occasion} onChange={e => setDraft({ ...draft, occasion: e.target.value })}>{OCCASIONS.map(occasion => <option key={occasion}>{occasion}</option>)}</select></label>
        <label>Имя получателя<input maxLength={60} value={draft.recipient_name} onChange={e => setDraft({ ...draft, recipient_name: e.target.value })} placeholder="Например, Анна" /></label>
        <div className="full recipient-picker"><label>Отметить аккаунт получателя <span>Необязательно · только зарегистрированные участники</span><input value={recipientQuery} onChange={e => { setRecipientQuery(e.target.value); setDraft({ ...draft, recipient_user_id: null }); }} placeholder="Найти по имени пользователя" /></label>
          {recipientSearching && <small className="muted">Ищем участников…</small>}
          {recipientResults.length > 0 && <div className="recipient-results">{recipientResults.map(person => <button type="button" key={person.id} onClick={() => { setDraft({ ...draft, recipient_user_id: person.id }); setRecipientQuery(person.name); setRecipientResults([]); }}><span className="recipient-avatar">{person.avatarUrl ? <img src={person.avatarUrl} alt="" /> : person.name.slice(0,1).toUpperCase()}</span><strong>{person.name}</strong><span>Отметить</span></button>)}</div>}
          {draft.recipient_user_id && <small className="muted">Аккаунт получателя отмечен в публикации.</small>}
        </div>
        <label className="full">Заголовок страницы<input maxLength={100} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} placeholder="С днём рождения, Аня!" /></label>
        <label className="full">Текст поздравления<textarea maxLength={3000} rows={5} value={draft.message} onChange={e => setDraft({ ...draft, message: e.target.value })} placeholder="Напишите несколько тёплых слов…" /></label>
        <div className="full"><label className="upload-label">Обложка <span>JPG, PNG или WebP · до 5 МБ</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => chooseFile(e.target.files?.[0] ?? null)} /></label>{(preview || draft.cover_path) && <div className="preview-wrap"><img src={preview || coverUrl(draft.cover_path)} alt="Предпросмотр обложки" /><button type="button" className="text-button" onClick={() => { setFile(null); setPreview(''); setDraft({ ...draft, cover_path: null }); }}>Убрать обложку</button></div>}</div>
        <div className="full greeting-design-editor">
          <h3>Оформление поздравления</h3>
          <div className="design-controls">
            <label>Шрифт текста<select value={draft.font_family} onChange={e => setDraft({ ...draft, font_family: e.target.value as Draft['font_family'] })}><option value="serif">Классический</option><option value="sans">Современный</option><option value="rounded">Мягкий округлый</option><option value="elegant">Элегантный</option></select></label>
            <label>Цвет текста<input type="color" value={draft.text_color} onChange={e => setDraft({ ...draft, text_color: e.target.value })}/></label>
            <label>Цвет фона<input type="color" value={draft.background_color} onChange={e => setDraft({ ...draft, background_color: e.target.value })}/></label>
            <label>Анимационный эффект<select value={draft.celebration_effect} onChange={e => setDraft({ ...draft, celebration_effect: e.target.value as Draft['celebration_effect'] })}><option value="none">Без эффекта</option><option value="confetti">Конфетти</option><option value="fireworks">Салют</option><option value="hearts">Сердечки</option><option value="petals">Лепестки</option><option value="snow">Снег</option><option value="sparkles">Мерцание</option></select></label>
          </div>
          <label className="upload-label">Своё изображение для фона <span>JPG, PNG или WebP · до 5 МБ</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => { const f=e.target.files?.[0]??null; setBackgroundFile(f); setBackgroundPreview(f?URL.createObjectURL(f):''); }}/></label>
          {(backgroundPreview || draft.background_path) && <div className="preview-wrap"><img src={backgroundPreview || coverUrl(draft.background_path ?? null)} alt="Предпросмотр фона"/><button type="button" className="text-button" onClick={() => { setBackgroundFile(null); setBackgroundPreview(''); setDraft({ ...draft, background_path: null }); }}>Убрать фон</button></div>}
          <p className="settings-hint">Эффекты воспроизводятся на странице поздравления. Пользовательские настройки устройства учитываются.</p>
        </div>
        <div className="full"><label className="upload-label">Анимированная обложка или видео <span>GIF, MP4, WebM · до 50 МБ</span><input type="file" accept="image/gif,video/mp4,video/webm" onChange={e => chooseMedia(e.target.files?.[0] ?? null)} /></label>{(mediaPreview || draft.media_path) && <div className="preview-wrap">{(mediaFile?.type === 'image/gif' || draft.media_type === 'image/gif') ? <img src={mediaPreview || mediaUrl(draft.media_path)} alt="Предпросмотр GIF"/> : <video src={mediaPreview || mediaUrl(draft.media_path)} controls muted playsInline/>}<button type="button" className="text-button" onClick={() => { setMediaFile(null); setMediaPreview(''); setDraft({ ...draft, media_path: null, media_type: null }); }}>Убрать медиа</button></div>}</div>
      </div>
      <div className="modal-footer"><button className="button ghost" onClick={() => setEditing(false)}>Отмена</button><button className="button secondary" disabled={busy} onClick={() => save(false)}>{busy ? 'Сохранение…' : 'Сохранить черновик'}</button><button className="button primary" disabled={busy} onClick={() => save(true)}>{busy ? 'Сохранение…' : 'Опубликовать'}</button></div>
    </section></div>}
    {toast && <div className="toast" role="status">{toast}</div>}
  </main>;
}
