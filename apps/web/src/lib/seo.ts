import type { Metadata } from 'next';

export const SITE_URL = 'https://zanmi.app';

/** 1200x630 share card (public/og-image.jpg). */
export const OG_IMAGE = {
    url: '/og-image.jpg',
    width: 1200,
    height: 630,
    alt: 'Zanmi: The AI Relationship That Feels Real',
    type: 'image/jpeg',
};

/**
 * Per-page Open Graph + Twitter tags. Next.js replaces (does not merge) the
 * root openGraph object, so every page that sets its own must re-include the image.
 */
export function pageSocial(opts: { title: string; description: string; path: string }): Pick<Metadata, 'openGraph' | 'twitter'> {
    const url = `${SITE_URL}${opts.path}`;
    return {
        openGraph: {
            type: 'website',
            siteName: 'Zanmi',
            locale: 'en_US',
            title: opts.title,
            description: opts.description,
            url,
            images: [OG_IMAGE],
        },
        twitter: {
            card: 'summary_large_image',
            title: opts.title,
            description: opts.description,
            images: [OG_IMAGE.url],
        },
    };
}

/** Zanmi+ prices shown on /pricing and in JSON-LD (keep in sync with PLAN_PRICING). */
export const ZANMI_PLUS_MONTHLY_USD = '9.99';
export const ZANMI_PLUS_ANNUAL_USD = '99.00';
