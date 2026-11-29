import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: 'Zanmi | The AI Relationship That Feels Real',
        short_name: 'Zanmi',
        description: 'Experience the most profound AI companionship.',
        start_url: '/app/chat',
        display: 'standalone',
        background_color: '#0d0a0b',
        theme_color: '#c4626a',
        icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
    };
}
