import type { MetadataRoute } from 'next';

/** Lets a rider add RideGuard to the home screen and open it full screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'RideGuard',
    short_name: 'RideGuard',
    description: 'Risk, speed and limit at a glance while you ride.',
    id: '/now',
    start_url: '/now',
    scope: '/',
    display: 'standalone',
    background_color: '#EDF1F7',
    theme_color: '#EDF1F7',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
