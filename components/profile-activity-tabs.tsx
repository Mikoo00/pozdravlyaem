'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type ActivityPage = {
  id: string;
  slug: string | null;
  title: string;
  occasion: string;
  recipient_name: string;
  cover_path: string | null;
  cover_url?: string | null;
  media_url?: string | null;
  media_type?: string | null;
  created_at: string;
  owner_id: string;
};
type ActivityRow = { id: string; created_at: string; pages: ActivityPage | ActivityPage[] };

const tabs = [
  { id: 'posts', label: 'Публикации' },
  { id: 'like', label: 'Нравится' },
  { id: 'save', label: 'Избранное' },
] as const;

function TabIcon({ type }: { type: (typeof tabs)[number]['id'] }) {
  if (type === 'posts') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/></svg>;
  }
  if (type === 'like') {
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.4 8.8c0 5.1-8.4 10.1-8.4 10.1S3.6 13.9 3.6 8.8a4.4 4.4 0 0 1 8.4-1.7 4.4 4.4 0 0 1 8.4 1.7Z"/></svg>;
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-4-6 4V4.5Z"/></svg>;
}

export default function ProfileActivityTabs({ userId, isOwner }: { userId: string; isOwner: boolean; savedPublic?: boolean }) {
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('posts');
  const [items, setItems] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [privateList, setPrivateList] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetch('/api/profile/activity?userId=' + encodeURIComponent(userId) + '&type=' + tab, { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Не удалось загрузить список.');
        if (active) {
          setItems(data.items || []);
          setPrivateList(Boolean(data.private));
        }
      })
      .catch((reason) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Ошибка загрузки.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [tab, userId]);

  const pageOf = (row: ActivityRow) => Array.isArray(row.pages) ? row.pages[0] : row.pages;

  return (
    <section className="profile-activity" aria-label="Публикации и сохранённое">
      <nav className="profile-activity-tabs" aria-label="Разделы профиля">
        {tabs.map((item) => (
          <button
            type="button"
            key={item.id}
            className={tab === item.id ? 'active' : ''}
            aria-pressed={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            <TabIcon type={item.id} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
      {loading ? (
        <p className="profile-activity-empty" role="status">Загружаю список…</p>
      ) : privateList ? (
        <div className="profile-activity-empty"><h3>Избранное скрыто</h3><p>Владелец профиля сделал этот список конфиденциальным.</p></div>
      ) : error ? (
        <p className="profile-activity-empty" role="alert">{error}</p>
      ) : items.length ? (
        <div className="profile-activity-grid">
          {items.map((row) => {
            const page = pageOf(row);
            if (!page?.slug) return null;
            return (
              <Link className="profile-activity-card" href={'/' + page.slug} key={row.id}>
                <span className="profile-activity-cover">
                  {page.media_url && page.media_type === 'image/gif' ? <img src={page.media_url} alt="" loading="lazy" /> : page.media_url && page.media_type?.startsWith('video/') ? <video src={page.media_url} autoPlay muted loop playsInline preload="metadata" aria-hidden="true" /> : page.cover_url ? <img src={page.cover_url} alt="" loading="lazy" /> : <span aria-hidden="true">WW</span>}
                </span>
                <strong>{page.title}</strong>
                <small>{page.occasion} · {new Date(page.created_at).toLocaleDateString('ru-RU')}</small>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="profile-activity-empty">
          <h3>{tab === 'like' ? 'Пока нет понравившихся публикаций' : tab === 'save' ? 'Пока нет избранного' : 'Пока нет публикаций'}</h3>
          <p>Когда здесь появятся публикации, они будут собраны в этом разделе.</p>
        </div>
      )}
    </section>
  );
}
