'use client';
import { useEffect, useState } from 'react';

const VAPID_PUBLIC_KEY = 'BFaIaVxvamXHW4y0rvippxgTAe7Amjc138DhCQKNxE7EUytzmHXlbIlQwjmusYVV6ixj2MI26CeAoLcXuwXT-VI';

function decodeKey(value: string) {
  const padded = value + '='.repeat((4 - value.length % 4) % 4);
  const raw = atob(padded.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, char => char.charCodeAt(0));
}

export default function PushSettings() {
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    const available = typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    setSupported(available);
    if (!available) return;
    navigator.serviceWorker.register('/sw.js').then(registration => registration.pushManager.getSubscription()).then(subscription => setEnabled(Boolean(subscription))).catch(() => setSupported(false));
  }, []);

  async function toggle() {
    if (busy) return;
    setBusy(true); setMessage('');
    try {
      if (!supported) throw new Error('Этот браузер не поддерживает push-уведомления.');
      const registration = await navigator.serviceWorker.register('/sw.js');
      const existing = await registration.pushManager.getSubscription();
      if (existing) {
        await fetch('/api/push/subscribe', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: existing.endpoint }) });
        await existing.unsubscribe();
        setEnabled(false); setMessage('Push-уведомления отключены.');
        return;
      }
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('Разрешите уведомления в настройках браузера.');
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeKey(VAPID_PUBLIC_KEY) });
      const response = await fetch('/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(subscription.toJSON()) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Не удалось включить уведомления.');
      setEnabled(true); setMessage('Готово! Теперь WWishes сможет присылать уведомления.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Не удалось изменить настройки уведомлений.');
    } finally { setBusy(false); }
  }

  return <section className="push-settings">
    <div><h3>Push-уведомления</h3><p>Получайте сообщения о подписчиках, комментариях и отметках «Нравится», даже когда WWishes закрыт.</p></div>
    <button type="button" className={enabled ? 'button secondary compact' : 'button primary compact'} onClick={toggle} disabled={busy || !supported}>
      {busy ? 'Подождите…' : enabled ? 'Отключить уведомления' : 'Включить уведомления'}
    </button>
    {message && <p className="push-settings-message" role="status">{message}</p>}
    {!supported && <p className="push-settings-message">Push недоступен в этом браузере. На iPhone установите WWishes на экран «Домой» и откройте приложение.</p>}
  </section>;
}
