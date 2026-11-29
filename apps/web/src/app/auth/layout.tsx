import type { Metadata } from 'next';

// Sign-in / account screens: keep out of search results, still crawlable for links.
export const metadata: Metadata = {
    robots: { index: false, follow: true },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}
