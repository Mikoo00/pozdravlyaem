import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
export const metadata: Metadata = {
  title: 'Поздравляем! — тёплые слова в одном месте',
  description: 'Создавайте страницы праздников, приглашайте гостей и собирайте пожелания по одной ссылке.',
};
export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="ru"><body>{children}</body></html>;
}
