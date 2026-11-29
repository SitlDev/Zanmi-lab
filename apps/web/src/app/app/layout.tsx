"use client";

import { Sidebar } from "@/components/layout/Sidebar";
import { PwaPrompt } from "@/components/pwa/PwaPrompt";
import { useSettingsStore } from "@/hooks/useSettingsStore";
import { useNeuralSync } from "@/hooks/useNeuralSync";
import { useEffect, useRef, Suspense } from "react";
import { LevelUpOverlay } from '@/components/feedback/LevelUpOverlay';
import { SessionGuard, LowCreditBanner } from '@/components/providers/SessionGuard';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { MessageSquare, History, User, Phone, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSession } from 'next-auth/react';
import { useInactivitySignOut } from '@/hooks/useInactivitySignOut';
import { useChatStore } from '@/hooks/useChatStore';
import { captureUserTelemetry } from '@/actions/telemetry';
import { useUserStore } from '@/hooks/useUserStore';
import { primeMicrophone, resolveVoiceAccess } from '@/lib/voice-access';
import { AgeGate } from '@/components/onboarding/AgeGate';

const MOBILE_NAV = [
    { label: 'Call', icon: Phone, href: '#', isAction: true },
    { label: 'Chat', icon: MessageSquare, href: '/app/chat' },
    { label: 'History Log', icon: History, href: '/app/chat?overlay=history' },
    { label: 'Profile', icon: User, href: '/app/chat?overlay=profile' },
    { label: 'Settings', icon: Settings, href: '/app/chat?overlay=settings' },
];

import { WelcomeOfferBanner } from '@/components/common/WelcomeOfferBanner';

export default function AppLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const { theme } = useSettingsStore();
    const { data: session, update } = useSession();
    const healedRef = useRef(false);
    useNeuralSync();
    useInactivitySignOut(); // Auto sign-out after 10 min of inactivity

    // ── Session self-repair ────────────────────────────────────────────────────
    useEffect(() => {
        if (healedRef.current) return;
        if (!session?.user?.id) return;
        const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(session.user.id);
        if (!isUUID) {
            healedRef.current = true;
            console.log('[Session Repair] Detected non-UUID userId, forcing token refresh...');
            update().then(() => {
                import('@/hooks/useNeuralSync');
                window.location.reload();
            });
        }
    }, [session, update]);

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme);
    }, [theme]);

    useEffect(() => {
        if (session?.user) {
            captureUserTelemetry().catch(err => console.error("Telemetry error", err));
        }
    }, [session]);

    return (
        <AgeGate>
            <div className="flex h-dvh bg-bg-primary text-text-primary overflow-hidden overflow-x-hidden w-full max-w-full touch-pan-y overscroll-x-none">
                <SessionGuard />
                <LowCreditBanner />
                <LevelUpOverlay />
                <PwaPrompt />
                <Suspense fallback={<div className="hidden md:block w-80 h-screen bg-bg-secondary border-r border-border shrink-0" />}>
                    <Sidebar />
                </Suspense>
                <main className="flex-1 flex flex-col relative overflow-hidden overflow-x-hidden pb-16 md:pb-0 w-full max-w-full touch-pan-y overscroll-x-none">
                    <WelcomeOfferBanner />
                    {children}
                </main>

                {/* Mobile Bottom Navigation — hidden on md+ where sidebar takes over */}
                <Suspense fallback={null}>
                    <MobileNavBar />
                </Suspense>
            </div>
        </AgeGate>
    );
}

import { isAdminEmail } from '@/lib/admins';

function MobileNavBarInner() {
    const pathname = usePathname();
    const router = useRouter();
    const searchParams = useSearchParams();
    const overlay = searchParams ? searchParams.get('overlay') : null;
    const { setVoiceOverlayOpen, unlockVoice, openUpgrade } = useChatStore();
    const { data: session } = useSession();

    const startWebVoice = async () => {
        // Inside the tap: unlock audio and ask for the mic now (Safari needs both in the gesture).
        unlockVoice();
        const micPromise = primeMicrophone();
        const isAdmin = session?.user?.email ? isAdminEmail(session.user.email) : false;
        // The cached plan can be stale or empty (private window); re-check with the server before saying no.
        const allowed = await resolveVoiceAccess(
            () => useUserStore.getState(),
            () => useUserStore.getState().syncAbundance(),
            isAdmin,
        );
        if (!allowed) {
            // Show the voice upgrade modal first (it lives on the chat page) instead of jumping to /checkout.
            if (pathname === '/app/chat') {
                openUpgrade('voice');
            } else {
                router.push('/app/chat?triggerUpgrade=voice');
            }
            return;
        }
        const micError = await micPromise;
        if (micError) {
            alert(micError);
            return;
        }
        if (pathname !== '/app/chat') {
            router.push('/app/chat');
            setTimeout(() => setVoiceOverlayOpen(true), 300);
        } else {
            setVoiceOverlayOpen(true);
        }
    };

    return (
        <nav
            className="fixed bottom-0 left-0 right-0 md:hidden z-50 bg-bg-secondary/95 backdrop-blur-3xl border-t border-border/20 w-full max-w-full overflow-hidden touch-pan-y"
            style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
            <div className="flex items-center justify-around px-1 py-1">
                {MOBILE_NAV.map((item) => {
                    if (item.isAction) {
                        return (
                            <button
                                key={item.label}
                                onClick={startWebVoice}
                                className="flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl transition-all min-w-0 flex-1 text-text-secondary/50 hover:text-text-secondary"
                            >
                                <item.icon size={22} className="transition-transform shrink-0" />
                                <span className="text-[10px] font-bold tracking-wide truncate opacity-60">
                                    {item.label}
                                </span>
                            </button>
                        );
                    }
                    const isHistoryLog = item.label === 'History Log';
                    const isProfile = item.label === 'Profile';
                    const isSettings = item.label === 'Settings';
                    const isChat = item.label === 'Chat';
                    const isActive = isHistoryLog
                        ? (pathname === '/app/chat' && overlay === 'history')
                        : isProfile
                        ? (pathname === '/app/profile' || (pathname === '/app/chat' && overlay === 'profile'))
                        : isSettings
                        ? (pathname === '/app/settings' || (pathname === '/app/chat' && overlay === 'settings'))
                        : isChat
                        ? (pathname === '/app/chat' && !overlay)
                        : (pathname === item.href);
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                "flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl transition-all min-w-0 flex-1",
                                isActive
                                    ? "text-accent-primary"
                                    : "text-text-secondary/50 hover:text-text-secondary"
                            )}
                        >
                            <item.icon
                                size={22}
                                className={cn(
                                    "transition-transform shrink-0",
                                    isActive && "scale-110"
                                )}
                            />
                            <span className={cn(
                                "text-[10px] font-bold tracking-wide truncate",
                                isActive ? "opacity-100" : "opacity-60"
                            )}>
                                {item.label}
                            </span>
                            {isActive && (
                                <span className="w-1 h-1 rounded-full bg-accent-primary mt-0.5" />
                            )}
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
}

function MobileNavBar() {
    return (
        <Suspense fallback={null}>
            <MobileNavBarInner />
        </Suspense>
    );
}
