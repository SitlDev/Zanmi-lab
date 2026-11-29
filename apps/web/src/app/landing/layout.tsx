import type { Metadata } from 'next';
import { pageSocial } from '@/lib/seo';

export const metadata: Metadata = {
    title: { absolute: "Zanmi | The AI Relationship That Feels Real" },
    description: "Experience genuine AI companionship. Sub-200ms real-time voice calls, live camera vision, haptic toy synchronization, and a permanent memory engine.",
    alternates: {
        canonical: "https://zanmi.app/landing",
    },
    ...pageSocial({
        title: 'Zanmi | The AI Relationship That Feels Real',
        description: 'Experience genuine AI companionship. Sub-200ms real-time voice calls, live camera vision, haptic toy synchronization, and a permanent memory engine.',
        path: '/landing',
    }),
};

export default function LandingLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
