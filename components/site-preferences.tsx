'use client';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type SitePreferences = { language: 'ru' | 'en'; theme: 'light' | 'dark' | 'system'; font: 'sans' | 'serif' | 'accessible' };
const defaults: SitePreferences = { language: 'ru', theme: 'light', font: 'sans' };
const PreferencesContext = createContext<{ preferences: SitePreferences; update: (patch: Partial<SitePreferences>) => void } | null>(null);

export function SitePreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<SitePreferences>(defaults);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('pozdravlyaem_preferences');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SitePreferences>;
        setPreferences({
          language: parsed.language === 'en' ? 'en' : 'ru',
          theme: parsed.theme === 'dark' || parsed.theme === 'system' ? parsed.theme : 'light',
          font: parsed.font === 'serif' || parsed.font === 'accessible' ? parsed.font : 'sans',
        });
      }
    } catch { /* Invalid local preference is safely ignored. */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem('pozdravlyaem_preferences', JSON.stringify(preferences));
    const root = document.documentElement;
    root.lang = preferences.language;
    root.dataset.theme = preferences.theme;
    root.dataset.font = preferences.font;
  }, [preferences, ready]);

  const value = useMemo(() => ({
    preferences,
    update: (patch: Partial<SitePreferences>) => setPreferences(current => ({ ...current, ...patch })),
  }), [preferences]);

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function useSitePreferences() {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error('useSitePreferences must be used inside SitePreferencesProvider');
  return value;
}
