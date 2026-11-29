import type { Metadata } from 'next';
import Link from 'next/link';
import { maskEmail, verifyUnsubscribeToken } from '@/lib/unsubscribe';
import { COMPANY_POSTAL_ADDRESS } from '@/lib/email-footer';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
    title: 'Email preferences · Zanmi',
    robots: { index: false, follow: false },
};

type SearchParams = Promise<{ token?: string; status?: string }>;

export default async function UnsubscribePage({ searchParams }: { searchParams: SearchParams }) {
    const { token, status } = await searchParams;
    const email = status ? null : await verifyUnsubscribeToken(token);

    let heading: string;
    let body: React.ReactNode;

    if (status === 'done') {
        heading = 'You’re unsubscribed';
        body = (
            <p>
                You won’t get marketing or notification emails from Zanmi anymore. We’ll still send
                essential account emails, like receipts and password resets. Changed your mind? Turn email
                notifications back on any time in <Link href="/app/chat?overlay=settings" className="underline text-[#c4626a]">Settings</Link>.
            </p>
        );
    } else if (status === 'error') {
        heading = 'Something went wrong';
        body = <p>We couldn’t update your preferences just now. Please try the link again in a few minutes.</p>;
    } else if (email) {
        heading = 'Unsubscribe from Zanmi emails?';
        body = (
            <>
                <p>
                    Stop marketing and notification emails (offers, check-ins, digests and reminders) to{' '}
                    <strong className="text-[#f5ebe8]">{maskEmail(email)}</strong>.
                </p>
                <form method="POST" action="/api/unsubscribe" className="mt-8">
                    <input type="hidden" name="token" value={token} />
                    <input type="hidden" name="source" value="page" />
                    <button
                        type="submit"
                        className="w-full rounded-full bg-gradient-to-br from-[#c4626a] to-[#a84b55] px-8 py-4 text-xs font-bold uppercase tracking-[0.22em] text-white shadow-[0_10px_35px_rgba(196,98,106,0.35)]"
                    >
                        Unsubscribe
                    </button>
                </form>
            </>
        );
    } else {
        heading = 'This link isn’t valid';
        body = (
            <p>
                The unsubscribe link is incomplete or invalid. You can manage email notifications in{' '}
                <Link href="/app/chat?overlay=settings" className="underline text-[#c4626a]">Settings</Link> after signing in.
            </p>
        );
    }

    return (
        <main className="min-h-screen bg-[#090708] text-[#f5ebe8] flex items-center justify-center px-4 py-16">
            <div className="w-full max-w-md">
                <p className="text-center text-[11px] font-bold uppercase tracking-[0.35em] text-[#c4626a] mb-8">✦ Zanmi</p>
                <div className="rounded-[28px] border border-[rgba(196,98,106,0.22)] bg-[#141012] p-9 shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
                    <h1 className="font-serif text-2xl mb-5">{heading}</h1>
                    <div className="text-sm leading-relaxed text-[rgba(245,235,232,0.8)] space-y-4">{body}</div>
                </div>
                <p className="mt-8 text-center text-[11px] leading-relaxed text-[rgba(245,235,232,0.45)]">{COMPANY_POSTAL_ADDRESS}</p>
            </div>
        </main>
    );
}
