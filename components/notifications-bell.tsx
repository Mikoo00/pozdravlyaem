'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function NotificationsBell() {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let active = true;
    const load = () => fetch('/api/notifications', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(data => { if (active && data) setUnread(Number(data.unread) || 0); }).catch(() => {});
    void load();
    const timer = window.setInterval(load, 60000);
    const refresh = () => void load();
    window.addEventListener('focus', refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);
  return <Link href="/notifications" className="notifications-bell" aria-label={unread ? `Уведомления, непрочитанных: ${unread}` : 'Уведомления'}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
    {unread > 0 && <span>{unread > 99 ? '99+' : unread}</span>}
  </Link>;
}
