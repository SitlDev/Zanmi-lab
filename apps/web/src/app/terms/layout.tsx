import type { Metadata } from 'next';
import { pageSocial } from '@/lib/seo';

export const metadata: Metadata = {
    title: "Terms of Service",
    description: "Read the Zanmi Terms of Service governing platform usage, 25+ eligibility, subscriptions, and AI companionship agreements.",
    alternates: {
        canonical: "https://zanmi.app/terms",
    },
    ...pageSocial({
        title: 'Terms of Service | Zanmi',
        description: 'Official terms and conditions governing platform usage, eligibility, subscriptions, and user safety.',
        path: '/terms',
    }),
};

export default function TermsLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
