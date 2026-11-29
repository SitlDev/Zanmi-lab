import { MetadataRoute } from 'next';

// lastModified = when each page's content last changed. Update the date when
// you edit a page's copy (not on every deploy).
export default function sitemap(): MetadataRoute.Sitemap {
    const baseUrl = 'https://zanmi.app';
    const ogImage = `${baseUrl}/og-image.jpg`;

    return [
        {
            url: `${baseUrl}/landing`,
            lastModified: '2026-10-17',
            changeFrequency: 'weekly',
            priority: 1.0,
            images: [ogImage],
        },
        {
            url: `${baseUrl}/pricing`,
            lastModified: '2026-10-18',
            changeFrequency: 'monthly',
            priority: 0.9,
            images: [ogImage],
        },
        {
            url: `${baseUrl}/faq`,
            lastModified: '2026-10-17',
            changeFrequency: 'monthly',
            priority: 0.8,
        },
        {
            url: `${baseUrl}/media`,
            lastModified: '2026-10-14',
            changeFrequency: 'monthly',
            priority: 0.6,
            images: [`${baseUrl}/zanmi_landing_hero_1772838351857.png`],
        },
        {
            url: `${baseUrl}/guidelines`,
            lastModified: '2026-10-17',
            changeFrequency: 'yearly',
            priority: 0.4,
        },
        {
            url: `${baseUrl}/disclaimer`,
            lastModified: '2026-10-17',
            changeFrequency: 'yearly',
            priority: 0.4,
        },
        {
            url: `${baseUrl}/terms`,
            lastModified: '2026-10-17',
            changeFrequency: 'yearly',
            priority: 0.3,
        },
        {
            url: `${baseUrl}/privacy`,
            lastModified: '2026-10-17',
            changeFrequency: 'yearly',
            priority: 0.3,
        },
    ];
}
