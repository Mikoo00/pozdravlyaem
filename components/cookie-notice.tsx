'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSitePreferences } from '@/components/site-preferences';
export default function CookieNotice() {
  const [visible, setVisible] = useState(false);
  const { preferences } = useSitePreferences();
  useEffect(() => { setVisible(localStorage.getItem('pozdravlyaem_cookie_notice') !== 'dismissed'); }, []);
  if (!visible) return null;
  const en = preferences.language === 'en';
  return <aside className="cookie-notice" role="dialog" aria-label={en ? 'Cookie notice' : 'Уведомление о файлах cookie'}>
    <div className="cookie-notice-copy">
      <strong>{en ? 'A little note about cookies' : 'Небольшое уведомление о Cookie'}</strong>
      <p>{en
        ? 'We use essential sign-in cookies and a first-party random identifier for view and like counts. No third-party advertising or analytics trackers are enabled.'
        : 'Мы используем технические Cookie для входа и собственный случайный идентификатор браузера для подсчёта просмотров и лайков. Сторонние рекламные и аналитические трекеры не подключены.'}</p>
      <div className="cookie-notice-links"><Link href="/cookies">{en ? 'Cookie policy' : 'Политика Cookie'}</Link><Link href="/privacy">{en ? 'Personal data policy' : 'Политика персональных данных'}</Link></div>
    </div>
    <button className="button primary compact" onClick={() => { localStorage.setItem('pozdravlyaem_cookie_notice', 'dismissed'); setVisible(false); }}>{en ? 'Got it' : 'Понятно'}</button>
  </aside>;
}
