import type { Metadata } from 'next';
import { pageSocial } from '@/lib/seo';

export const metadata: Metadata = {
    title: "Plans & Pricing | Zanmi AI Companion",
    description: "Explore Zanmi membership plans. From 100% free daily Signal tier to Zanmi+ unlocking voice calls, live vision, unlimited photos, and smart haptics.",
    alternates: {
        canonical: "https://zanmi.app/checkout",
    },
    ...pageSocial({
        title: 'Plans & Pricing | Zanmi AI Companion',
        description: 'Choose your Zanmi experience. Free daily conversations or Zanmi+ with fewer limits for adults 25+, real-time voice, and haptic sync.',
        path: '/checkout',
    }),
};

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
