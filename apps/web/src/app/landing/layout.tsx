import type { Metadata } from 'next';
import { pageSocial } from '@/lib/seo';

export const metadata: Metadata = {
    title: { absolute: "Zanmi | The AI Relationship That Feels Real" },
    description: "Experience genuine AI companionship. A companion who remembers your stories, grows closer over time, and talks with you in real time.",
    alternates: {
        canonical: "https://zanmi.app/landing",
    },
    ...pageSocial({
        title: 'Zanmi | The AI Relationship That Feels Real',
        description: 'Experience genuine AI companionship. A companion who remembers your stories, grows closer over time, and talks with you in real time.',
        path: '/landing',
    }),
};

export default function LandingLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
