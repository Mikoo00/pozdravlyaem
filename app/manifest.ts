import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'WWishes — тёплые слова',
    short_name: 'WWishes',
    description: 'Создавайте поздравления, делитесь историями и находите вдохновение.',
    start_url: '/explore',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui'],
    orientation: 'portrait-primary',
    background_color: '#171a17',
    theme_color: '#171a17',
    lang: 'ru',
    categories: ['social', 'lifestyle'],
    icons: [
      { src: '/wwishes-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/wwishes-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: '/wwishes-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
    ],
  };
}
