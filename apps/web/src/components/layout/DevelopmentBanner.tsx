"use client";

import React, { useEffect, useState } from 'react';
import { getTemporaryPremiumBannerStatus } from '@/actions/public-config';
import { AlertTriangle, Sparkles, LogOut } from 'lucide-react';
import { signOut } from 'next-auth/react';
import { cn } from '@/lib/utils';

export function DevelopmentBanner() {
    const [config, setConfig] = useState<{ enabled: boolean; expires_at: string | null } | null>(null);

    useEffect(() => {
        getTemporaryPremiumBannerStatus().then(res => {
            setConfig(res);
        }).catch(err => {
            console.error("Failed to fetch temporary premium configuration:", err);
        });
    }, []);

    const handleSignOut = () => {
        signOut({ callbackUrl: '/auth/login' });
    };

    if (!config?.enabled) {
        return null;
    }

    return (
        <div className="w-full bg-amber-500/10 border-b border-amber-500/20 backdrop-blur-md px-4 py-3 sm:px-6 relative z-40">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-center sm:text-left">
                <div className="flex flex-col sm:flex-row items-center gap-2.5">
                    <div className="flex items-center gap-2">
                        <AlertTriangle className="text-amber-400 shrink-0" size={15} />
                        <span className="text-[11px] font-black uppercase tracking-wider text-amber-300">
                            Active Development
                        </span>
                    </div>
                    <span className="text-[10px] text-text-secondary leading-normal max-w-2xl">
                        Access to companion will be periodically interrupted. Ask to logout and log back in to resume usage if connections drop. Enjoy temporary Premium access on us during this active development phase!
                    </span>
                    {config?.enabled && (
                        <div className="inline-flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full text-[9px] font-black text-emerald-400 uppercase tracking-widest mt-1 sm:mt-0">
                            <Sparkles size={8} className="animate-pulse" />
                            Temp Premium Enabled
                        </div>
                    )}
                </div>
                
                <button
                    onClick={handleSignOut}
                    className="inline-flex items-center justify-center gap-1.5 self-center sm:self-auto px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-white transition-colors border border-white/10 hover:border-white/20 text-[9px] font-black uppercase tracking-wider"
                >
                    <LogOut size={10} />
                    Logout
                </button>
            </div>
        </div>
    );
}
