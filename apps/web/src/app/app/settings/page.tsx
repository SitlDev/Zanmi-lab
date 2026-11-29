"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { SettingsView } from '@/components/settings/SettingsView';
import { Settings, Loader2 } from 'lucide-react';

export default function SettingsPage() {
    const router = useRouter();

    useEffect(() => {
        router.replace('/app/chat?overlay=settings');
    }, [router]);

    return (
        <div className="flex-1 min-h-screen bg-bg-primary flex flex-col items-center justify-center text-text-muted">
            <Loader2 className="animate-spin text-accent-primary mb-2" size={24} />
            <span className="text-micro font-black uppercase tracking-widest">Opening Settings...</span>
        </div>
    );
}
