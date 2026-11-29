import type { Metadata } from 'next';
import { pageSocial } from '@/lib/seo';

export const metadata: Metadata = {
    title: "Privacy Policy",
    description: "Read how Zanmi protects your privacy, memory vaults, conversation transcripts, and encrypted account data with end-to-end security standards.",
    alternates: {
        canonical: "https://zanmi.app/privacy",
    },
    ...pageSocial({
        title: 'Privacy Policy | Zanmi',
        description: 'Privacy commitments, data encryption standards, and user rights at Zanmi.',
        path: '/privacy',
    }),
};

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
