"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function SignupPage() {
    const router = useRouter();

    useEffect(() => {
        // Redirect to unified Auth page in Sign Up mode, preserving callbackUrl & other params
        const search = typeof window !== 'undefined' ? window.location.search : '';
        const params = new URLSearchParams(search);
        params.set('mode', 'signup');
        router.replace(`/auth/login?${params.toString()}`);
    }, [router]);

    return (
        <main className="min-h-screen bg-[#0d0a0b] flex items-center justify-center text-text-muted">
            <span className="text-micro font-black uppercase tracking-widest animate-pulse">Redirecting to Sanctuary...</span>
        </main>
    );
}
