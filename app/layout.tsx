import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import './animations.css';
import { SitePreferencesProvider } from '@/components/site-preferences';
import CookieNotice from '@/components/cookie-notice';
import SiteFooter from '@/components/site-footer';
import PwaInstall from '@/components/pwa-install';
import AppBottomNav from '@/components/app-bottom-nav';
import PageBackButton from '@/components/page-back-button';
import ViewportHeight from '@/components/viewport-height';

export const metadata: Metadata = {
  title: 'WWishes — тёплые слова в одном месте',
  description: 'WWishes — создавайте страницы праздников, делитесь поздравлениями и собирайте тёплые пожелания.',
  applicationName: 'WWishes',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'WWishes',
  },
  icons: {
    icon: '/wwishes-icon.svg',
    shortcut: '/wwishes-icon.svg',
    apple: '/wwishes-icon-192.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#171a17',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="ru">
      <body>
        <ViewportHeight />
        <SitePreferencesProvider>
          <PageBackButton />
          {children}
          <AppBottomNav />
          <SiteFooter />
          <CookieNotice />
          <PwaInstall />
        </SitePreferencesProvider>
      </body>
    </html>
  );
}
