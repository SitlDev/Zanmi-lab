import type { Metadata } from 'next';
import { pageSocial } from '@/lib/seo';

export const metadata: Metadata = {
    title: "Press & Media Kit",
    description: "Official press kit, brand logos, high-resolution product imagery, executive quotes, and coverage guidelines for Zanmi AI Companion.",
    alternates: {
        canonical: "https://zanmi.app/media",
    },
    ...pageSocial({
        title: 'Press & Media Kit | Zanmi AI Companion',
        description: 'Official press kit, brand assets, logos, and product imagery for Zanmi.',
        path: '/media',
    }),
};

export default function MediaLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
