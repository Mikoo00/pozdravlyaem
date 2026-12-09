'use client';

import { useEffect, useState } from 'react';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

export default function PwaInstall() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch((error) => {
          console.error('WWishes service worker registration failed:', error);
        });
      });
    }

    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    try {
      if (localStorage.getItem('wwishes_install_dismissed') === '1') return;
    } catch { /* Storage can be unavailable in private browsing. */ }

    const isAppleMobile = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isAppleMobile) setVisible(true);

    const handleInstallAvailable = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
      setVisible(true);
    };
    window.addEventListener('beforeinstallprompt', handleInstallAvailable);
    window.addEventListener('appinstalled', () => {
      setVisible(false);
      setInstallEvent(null);
    });

    return () => window.removeEventListener('beforeinstallprompt', handleInstallAvailable);
  }, []);

  async function install() {
    if (!installEvent) {
      setShowIosHelp(true);
      return;
    }
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === 'accepted') setVisible(false);
    setInstallEvent(null);
  }

  function dismiss() {
    setVisible(false);
    setShowIosHelp(false);
    try { localStorage.setItem('wwishes_install_dismissed', '1'); } catch { /* Ignore unavailable storage. */ }
  }

  if (!visible) return null;

  return (
    <>
      <aside className="pwa-install-banner" aria-label="Установка WWishes">
        <span className="pwa-install-mark">✳</span>
        <span className="pwa-install-copy"><strong>WWishes как приложение</strong><small>Добавьте на главный экран телефона</small></span>
        <button type="button" className="pwa-install-action" onClick={install}>Установить</button>
        <button type="button" className="pwa-install-close" onClick={dismiss} aria-label="Закрыть">×</button>
      </aside>
      {showIosHelp && (
        <div className="pwa-help-backdrop" role="presentation" onClick={() => setShowIosHelp(false)}>
          <section className="pwa-help-card" role="dialog" aria-modal="true" aria-labelledby="pwa-help-title" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="pwa-help-close" onClick={() => setShowIosHelp(false)} aria-label="Закрыть">×</button>
            <h2 id="pwa-help-title">Добавить WWishes на экран «Домой»</h2>
            <ol>
              <li>Нажмите кнопку <strong>«Поделиться»</strong> в Safari.</li>
              <li>Выберите <strong>«На экран Домой»</strong>.</li>
              <li>Нажмите <strong>«Добавить»</strong>.</li>
            </ol>
            <p>После этого WWishes будет запускаться отдельным окном, как приложение.</p>
          </section>
        </div>
      )}
    </>
  );
}
