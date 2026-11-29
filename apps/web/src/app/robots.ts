import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    const baseUrl = 'https://zanmi.app';
    const disallowedPaths = ['/app$', '/app/', '/admin', '/api/', '/auth/callback', '/auth/reset'];

    return {
        rules: [
            {
                userAgent: '*',
                allow: '/',
                disallow: disallowedPaths,
            },
            {
                userAgent: 'Googlebot',
                allow: '/',
                disallow: disallowedPaths,
            },
            {
                userAgent: 'Googlebot-Image',
                allow: ['/public/', '/avatars/', '/illustrations/'],
                disallow: disallowedPaths,
            },
            {
                userAgent: 'Bingbot',
                allow: '/',
                disallow: disallowedPaths,
            },
            {
                userAgent: 'Applebot',
                allow: '/',
                disallow: disallowedPaths,
            },
            {
                userAgent: 'DuckDuckBot',
                allow: '/',
                disallow: disallowedPaths,
            },
            {
                userAgent: 'YandexBot',
                allow: '/',
                disallow: disallowedPaths,
            },
            {
                userAgent: 'Baiduspider',
                allow: '/',
                disallow: disallowedPaths,
            },
            {
                userAgent: 'NaverBot',
                allow: '/',
                disallow: disallowedPaths,
            },
            {
                userAgent: 'Yeti',
                allow: '/',
                disallow: disallowedPaths,
            },
            {
                userAgent: 'PerplexityBot',
                allow: '/',
                disallow: disallowedPaths,
            },
            {
                userAgent: 'GPTBot',
                allow: '/',
                disallow: disallowedPaths,
            },
            {
                userAgent: 'ClaudeBot',
                allow: '/',
                disallow: disallowedPaths,
            },
        ],
        sitemap: `${baseUrl}/sitemap.xml`,
        host: baseUrl,
    };
}
