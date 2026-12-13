'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSitePreferences } from '@/components/site-preferences';

export default function SiteSettingsClient() {
  const { preferences, update } = useSitePreferences();
  const [savedPublic, setSavedPublic] = useState(false);
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [privacyMessage, setPrivacyMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/profile/activity?type=save', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) return;
        const data = await response.json();
        if (!cancelled) setSavedPublic(Boolean(data.savedPublic));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  async function changeSavedPrivacy(enabled: boolean) {
    setPrivacyBusy(true);
    setPrivacyMessage('');
    try {
      const response = await fetch('/api/profile/activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'privacy', enabled }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Не удалось сохранить настройку.');
      }
      setSavedPublic(enabled);
      setPrivacyMessage('Настройка сохранена.');
    } catch (error) {
      setPrivacyMessage(
        error instanceof Error ? error.message : 'Ошибка сохранения.',
      );
    } finally {
      setPrivacyBusy(false);
    }
  }

  return (
    <main className="app-shell settings-shell">
      <header className="settings-page-header">
        <Link href="/profile" className="settings-back">‹</Link>
        <div>
          <p className="eyebrow">WWISHES</p>
          <h1>Настройки сайта</h1>
        </div>
      </header>

      <section className="settings-panel settings-page-panel">
        <h2>Внешний вид и язык</h2>
        <p>Настройки сохраняются в этом браузере и применяются при следующих посещениях сайта.</p>
        <div className="settings-grid">
          <label>
            Язык интерфейса
            <select
              value={preferences.language}
              onChange={(event) => update({ language: event.target.value as 'ru' | 'en' })}
            >
              <option value="ru">Русский</option>
              <option value="en">English</option>
            </select>
          </label>
          <label>
            Тема сайта
            <select
              value={preferences.theme}
              onChange={(event) => update({ theme: event.target.value as 'light' | 'dark' | 'system' })}
            >
              <option value="light">Светлая</option>
              <option value="dark">Тёмная</option>
              <option value="system">Как в системе</option>
            </select>
          </label>
          <label>
            Шрифт сайта
            <select
              value={preferences.font}
              onChange={(event) => update({ font: event.target.value as 'sans' | 'serif' | 'accessible' })}
            >
              <option value="sans">Современный</option>
              <option value="serif">С засечками</option>
              <option value="accessible">Удобный для чтения</option>
            </select>
          </label>
        </div>
        <p className="settings-hint">Перевод отдельных разделов ещё будет расширяться. Системная тема учитывает настройки устройства.</p>
      </section>

      <section className="settings-shortcuts">
        <Link href="/settings/notifications">
          <span className="profile-shortcut-icon">♧</span>
          <span><strong>Push-уведомления</strong><small>Подписчики, комментарии и отметки «Нравится»</small></span>
          <b>›</b>
        </Link>
        <Link href="/notifications">
          <span className="profile-shortcut-icon">♧</span>
          <span><strong>Центр уведомлений</strong><small>Посмотреть новые события и сообщения</small></span>
          <b>›</b>
        </Link>
      </section>

      <section className="settings-panel settings-page-panel profile-privacy-setting">
        <h2>Конфиденциальность</h2>
        <label>
          <input
            type="checkbox"
            checked={savedPublic}
            disabled={privacyBusy}
            onChange={(event) => void changeSavedPrivacy(event.target.checked)}
          />
          Показывать мой список «Избранное» в публичном профиле
        </label>
        <p className="settings-hint">По умолчанию список доступен только вам.</p>
        {privacyMessage && <p role="status" className="settings-hint">{privacyMessage}</p>}
      </section>
    </main>
  );
}
