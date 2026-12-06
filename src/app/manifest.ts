import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'JuanDerQuest',
    short_name: 'JuanDerQuest',
    description: 'Discover photographed destinations, trails, and local quests across the Ilocos Region (Region I).',
    start_url: '/explore',
    display: 'standalone',
    background_color: '#FAF9F5',
    theme_color: '#FAF9F5',
    icons: [
      {
        src: '/logo.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
