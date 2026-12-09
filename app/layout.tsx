import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import './animations.css';
import { SitePreferencesProvider } from '@/components/site-preferences';
import CookieNotice from '@/components/cookie-notice';
import SiteFooter from '@/components/site-footer';

export const metadata: Metadata = {
  title: 'WWishes — тёплые слова в одном месте',
  description: 'WWishes — создавайте страницы праздников, делитесь поздравлениями и собирайте тёплые пожелания.',
};
export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="ru"><body><SitePreferencesProvider>{children}<SiteFooter/><CookieNotice/></SitePreferencesProvider></body></html>;
}
