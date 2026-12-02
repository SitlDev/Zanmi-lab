"use client";

import React, { useEffect, useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import { postToNative } from '@/lib/native-bridge';

/**
 * In the store app, every upgrade entry point opens the native paywall (Apple / Google in-app purchase,
 * plus the web checkout link where the store allows it). An app build without the bridge falls back to a notice.
 */
export function StoreMembershipNotice({ isOpen, onClose, reason }: { isOpen: boolean; onClose: () => void; reason?: string }) {
    const [nativeOpened, setNativeOpened] = useState(false);
    useEffect(() => {
        if (!isOpen) { setNativeOpened(false); return; }
        if (postToNative({ type: 'zanmi:open-paywall', reason })) {
            setNativeOpened(true);
            onClose();
        }
    }, [isOpen, onClose, reason]);
    if (!isOpen || nativeOpened) return null;
    return (
        <div className="fixed inset-0 z-[9500] flex items-center justify-center bg-black/60 p-6" onClick={onClose} role="dialog" aria-modal="true">
            <div className="w-full max-w-sm rounded-lg border border-border bg-bg-elevated p-6 text-center shadow-modal" onClick={(e) => e.stopPropagation()}>
                <button onClick={onClose} aria-label="Close" className="float-right -mt-2 -mr-2 p-2 text-text-muted hover:text-text-primary"><X size={18} /></button>
                <Sparkles className="mx-auto text-accent-primary" size={28} />
                <h2 className="mt-3 font-display text-xl text-text-primary">Zanmi+ is coming to the app</h2>
                <p className="mt-2 text-sm text-text-secondary">
                    Memberships will be available right here soon. If you already have Zanmi+, everything you have keeps working in the app.
                </p>
                <button onClick={onClose} className="mt-5 w-full rounded-md bg-accent-primary py-2.5 text-sm font-semibold text-white">Got it</button>
            </div>
        </div>
    );
}
