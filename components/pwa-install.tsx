'use client';

import { useEffect, useState } from 'react';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

const DISMISS_KEY = 'wwishes_install_dismissed_until';
const DISMISS_DAYS = 7;

export default function PwaInstall() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [visible, setVisible] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);

  useEffect(() => {
    let mounted = true;

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((error) => {
        console.error('WWishes service worker registration failed:', error);
      });
    }

    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) return;

    const apple = /iphone|ipad|ipod/i.test(navigator.userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const android = /android/i.test(navigator.userAgent);
    setIsIos(apple);
    setIsAndroid(android);

    // Old builds stored a permanent "1" value. Ignore it so the install
    // invitation can return after this upgrade instead of staying hidden forever.
    try {
      const dismissedUntil = Number(localStorage.getItem(DISMISS_KEY) || 0);
      if (dismissedUntil > Date.now()) return;
    } catch { /* Storage may be unavailable in private mode. */ }

    // Always provide a manual install path on mobile, even when the browser
    // does not dispatch beforeinstallprompt (or has already consumed it).
    if (mounted && (apple || android)) setVisible(true);

    const handleInstallAvailable = (event: Event) => {
      event.preventDefault();
      if (!mounted) return;
      setInstallEvent(event as InstallPromptEvent);
      setVisible(true);
    };

    const handleInstalled = () => {
      setVisible(false);
      setShowHelp(false);
      setInstallEvent(null);
      try { localStorage.removeItem(DISMISS_KEY); } catch { /* Ignore unavailable storage. */ }
    };

    window.addEventListener('beforeinstallprompt', handleInstallAvailable);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      mounted = false;
      window.removeEventListener('beforeinstallprompt', handleInstallAvailable);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  async function install() {
    if (!installEvent) {
      setShowHelp(true);
      return;
    }

    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice.outcome === 'accepted') setVisible(false);
    } catch (error) {
      console.error('WWishes install prompt failed:', error);
      setShowHelp(true);
    } finally {
      setInstallEvent(null);
    }
  }

  function dismiss() {
    setVisible(false);
    setShowHelp(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now() + DISMISS_DAYS * 24 * 60 * 60 * 1000));
    } catch { /* Ignore unavailable storage. */ }
  }

  if (!visible) return null;

  return (
    <>
      <aside className="pwa-install-banner" aria-label="Установка WWishes">
        <span className="pwa-install-mark" aria-hidden="true">✳</span>
        <span className="pwa-install-copy">
          <strong>WWishes как приложение</strong>
          <small>Установите на главный экран — будет открываться отдельно</small>
        </span>
        <button type="button" className="pwa-install-action" onClick={install}>
          Установить
        </button>
        <button type="button" className="pwa-install-close" onClick={dismiss} aria-label="Напомнить позже">×</button>
      </aside>

      {showHelp && (
        <div className="pwa-help-backdrop" role="presentation" onClick={() => setShowHelp(false)}>
          <section className="pwa-help-card" role="dialog" aria-modal="true" aria-labelledby="pwa-help-title" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="pwa-help-close" onClick={() => setShowHelp(false)} aria-label="Закрыть">×</button>
            <h2 id="pwa-help-title">Как установить WWishes</h2>
            {isIos ? (
              <ol>
                <li>Откройте WWishes в браузере Safari.</li>
                <li>Нажмите кнопку <strong>«Поделиться»</strong>.</li>
                <li>Выберите <strong>«На экран Домой»</strong>, затем нажмите <strong>«Добавить»</strong>.</li>
              </ol>
            ) : isAndroid ? (
              <ol>
                <li>Откройте меню браузера — значок <strong>⋮</strong> вверху.</li>
                <li>Выберите <strong>«Установить приложение»</strong> или <strong>«Добавить на главный экран»</strong>.</li>
                <li>Подтвердите установку.</li>
              </ol>
            ) : (
              <ol>
                <li>Откройте меню браузера.</li>
                <li>Найдите пункт <strong>«Установить WWishes»</strong> или <strong>«Установить приложение»</strong>.</li>
                <li>Подтвердите установку.</li>
              </ol>
            )}
            <p>Если пункта установки нет, обновите страницу и попробуйте открыть сайт в Chrome (Android) или Safari (iPhone/iPad).</p>
          </section>
        </div>
      )}
    </>
  );
}
