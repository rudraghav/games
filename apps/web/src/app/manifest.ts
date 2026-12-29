import type { MetadataRoute } from 'next';

/** Lets a phone keep Games on its Home Screen, which an iPhone needs before it allows alerts. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Games',
    short_name: 'Games',
    description: 'House parties, card games and board games with friends.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f6f3ed',
    theme_color: '#f6f3ed',
    icons: [
      { src: '/app-icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/app-icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
