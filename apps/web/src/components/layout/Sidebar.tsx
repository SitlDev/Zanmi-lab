"use client";

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { MessageSquare, History, User, Heart, Settings, Phone, Home, LogOut, BookOpen, HelpCircle, BookHeart, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useOnboardingStore } from '@/hooks/useOnboardingStore';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { useChatStore } from '@/hooks/useChatStore';
import { Portrait } from '../portraits/Portrait';
import { clearAllStores } from '@/utils/clearAllStores';
import { useUserStore } from '@/hooks/useUserStore';
import { useSession } from 'next-auth/react';
import { useActivePortrait } from '@/hooks/useActivePortrait';
import { isAdminEmail } from '@/lib/admins';

function SidebarInner() {
    const pathname = usePathname();
    const router = useRouter();
    const searchParams = useSearchParams();
    const overlay = searchParams ? searchParams.get('overlay') : null;

    const navItems = [
        { label: 'Chat', icon: MessageSquare, href: '/app/chat' },
        { label: 'History Log', icon: History, href: '/app/chat?overlay=history' },
        { label: 'Companions', icon: Users, href: '/app/companions' },
        { label: 'Memory Journal', icon: BookHeart, href: '/app/memories' },
    ];

    const { setVoiceOverlayOpen, unlockVoice } = useChatStore();
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const { data } = useOnboardingStore();
    const { health, phaseId, mood, avatarId, avatarGender, partnerAge, name: partnerName } = useRelationshipStore();
    const portrait = useActivePortrait();
    const { data: session } = useSession();

    const handleLogout = async () => {
        setIsLoggingOut(true);
        clearAllStores();
        const { signOut } = await import('next-auth/react');
        await signOut({ callbackUrl: '/auth/login' });
    };

    const PHASES = [
        "Initial Connection",
        "Developing Rapport",
        "Active Intimacy",
        "Deepening Synchronization",
        "Full Integration"
    ];

    return (
        <aside className="hidden md:flex md:flex-col w-80 h-screen bg-bg-secondary border-r border-border p-6 overflow-y-auto">
            {/* App Logo & Title (Desktop Only) */}
            <Link 
                href="/app/chat" 
                className="flex items-center gap-3 px-2 mb-6 group transition-all shrink-0"
            >
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-accent-primary via-rose-500 to-rose-400 flex items-center justify-center text-white shadow-md shadow-rose-500/20 group-hover:scale-105 transition-transform">
                    <Heart size={18} className="fill-white text-white" />
                </div>
                <span className="font-display font-bold text-xl tracking-tight text-text-primary group-hover:text-accent-primary transition-colors">
                    Zanmi
                </span>
            </Link>

            {/* Partner Card */}
            <div className="mb-10">
                <div className="p-5 rounded-[2rem] bg-surface/50 border border-border/80 flex flex-col items-center text-center space-y-4 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
                    <div className="w-20 h-20 rounded-full p-0.5 bg-accent-primary/20 relative">
                        <Portrait
                            portrait={portrait as any}
                            mood={mood}
                            className="w-full h-full rounded-full object-cover"
                        />
                    </div>
                    <div>
                        <h2 className="font-display font-bold leading-none mb-1 text-base">{partnerName}</h2>
                        <p className="text-[10px] text-text-muted font-bold uppercase tracking-wider">{PHASES[phaseId - 1]}</p>
                    </div>
                    <div className="w-full h-1 bg-border/40 rounded-full overflow-hidden">
                        <div className="h-full bg-accent-primary transition-all duration-500" style={{ width: `${health}%` }} />
                    </div>
                </div>
            </div>

            {/* Navigation */}
            <nav className="space-y-1.5 flex-1">
                {navItems.map((item) => {
                    const isHistory = item.label === 'History Log';
                    const isChat = item.label === 'Chat';
                    const isActive = isHistory
                        ? (pathname === '/app/chat' && overlay === 'history')
                        : isChat
                        ? (pathname === '/app/chat' && !overlay)
                        : (pathname === item.href);

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                "flex items-center gap-3 px-4 py-3 rounded-xl transition-all group",
                                isActive
                                    ? "bg-accent-primary text-white shadow-[0_4px_12px_rgba(196,98,106,0.15)]"
                                    : "text-text-secondary hover:bg-surface hover:text-text-primary"
                            )}
                        >
                            <item.icon size={20} className={cn(!isActive && "group-hover:scale-105 transition-transform")} />
                            <span className="text-small font-semibold">{item.label}</span>
                        </Link>
                    );
                })}
            </nav>

            {/* Footer Actions */}
            <div className="mt-auto pt-6 space-y-2 border-t border-border">
                <Link
                    href="/app/chat?overlay=profile"
                    className={cn(
                        "flex items-center gap-3 px-4 py-3 rounded-xl transition-all group",
                        (pathname === '/app/profile' || (pathname === '/app/chat' && overlay === 'profile'))
                            ? "bg-accent-primary text-white shadow-[0_4px_12px_rgba(196,98,106,0.15)]"
                            : "text-text-secondary hover:bg-surface hover:text-text-primary"
                    )}
                >
                    <User size={20} className={cn(!(pathname === '/app/profile' || (pathname === '/app/chat' && overlay === 'profile')) && "group-hover:scale-110 transition-transform")} />
                    <span className="text-small font-semibold">Profile</span>
                </Link>
                <Link
                    href="/app/chat?overlay=settings"
                    className={cn(
                        "flex items-center gap-3 px-4 py-3 rounded-xl transition-all group",
                        (pathname === '/app/settings' || (pathname === '/app/chat' && overlay === 'settings'))
                            ? "bg-accent-primary text-white shadow-[0_4px_12px_rgba(196,98,106,0.15)]"
                            : "text-text-secondary hover:bg-surface hover:text-text-primary"
                    )}
                >
                    <Settings size={20} className={cn(!(pathname === '/app/settings' || (pathname === '/app/chat' && overlay === 'settings')) && "group-hover:scale-110 transition-transform")} />
                    <span className="text-small font-semibold">Settings</span>
                </Link>
                <button
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-text-secondary hover:bg-danger/10 hover:text-danger transition-all group cursor-pointer"
                >
                    <LogOut size={20} className="group-hover:scale-110 transition-transform" />
                    <span className="text-small font-semibold">{isLoggingOut ? 'Signing out…' : 'Sign Out'}</span>
                </button>
            </div>
        </aside>
    );
}

export const Sidebar: React.FC = () => {
    return (
        <Suspense fallback={<aside className="w-64 bg-bg-secondary border-r border-border hidden md:flex flex-col h-full" />}>
            <SidebarInner />
        </Suspense>
    );
};
