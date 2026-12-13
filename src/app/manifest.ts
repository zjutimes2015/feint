import { defaultMessages } from '@/i18n/messages';
import type { MetadataRoute } from 'next';

/**
 * Generates the Web App Manifest for the application
 *
 * ref: https://github.com/amannn/next-intl/blob/main/examples/example-app-router/src/app/manifest.ts
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: defaultMessages.Metadata.name || 'FEINT · AI Boxing & Dance',
    short_name: 'FEINT',
    description: defaultMessages.Metadata.description,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#070a14',
    theme_color: '#f97316',
    categories: ['fitness', 'sports', 'entertainment'],
    icons: [
      {
        src: '/apple-touch-icon.png',
        sizes: '180x180',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/android-chrome-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/android-chrome-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'FEINT DANCE',
        short_name: 'Dance',
        url: '/zh/dance',
      },
      {
        name: 'AI Boxing Coach',
        short_name: 'Coach',
        url: '/zh/coach',
      },
      {
        name: '1v1 Live Ring',
        short_name: '1v1 Ring',
        url: '/zh/ring',
      },
    ],
  };
}
