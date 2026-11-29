"use client";

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Share, PlusSquare, X, Smartphone, Download } from 'lucide-react';

export const PwaPrompt: React.FC = () => {
    const [isVisible, setIsVisible] = useState(false);
    const [isIos, setIsIos] = useState(false);
    const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

    useEffect(() => {
        // Only run on client side
        if (typeof window === 'undefined') return;

        // 1. Check if user is on mobile
        const isMobileDevice = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
        if (!isMobileDevice) return;

        // 2. Check if already running in standalone mode (installed)
        const isStandalone = 
            window.matchMedia('(display-mode: standalone)').matches || 
            (window.navigator as any).standalone === true;

        if (isStandalone) return;

        // 3. Check if user has previously dismissed the prompt
        const isDismissed = localStorage.getItem('zanmi-pwa-dismissed') === 'true';
        if (isDismissed) return;

        // Determine platform
        const iosDevice = /iPhone|iPad|iPod/i.test(navigator.userAgent);
        setIsIos(iosDevice);

        // For Android/Chrome native install prompt
        const handleBeforeInstallPrompt = (e: Event) => {
            e.preventDefault();
            setDeferredPrompt(e);
            setIsVisible(true);
        };

        window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

        // For iOS devices, wait a few seconds after load then display guide
        if (iosDevice) {
            const timer = setTimeout(() => {
                setIsVisible(true);
            }, 6000);
            return () => clearTimeout(timer);
        }

        return () => {
            window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        };
    }, []);

    const handleInstallAndroid = async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        console.log(`[PWA] Installation outcome: ${outcome}`);
        setDeferredPrompt(null);
        setIsVisible(false);
    };

    const handleDismiss = () => {
        localStorage.setItem('zanmi-pwa-dismissed', 'true');
        setIsVisible(false);
    };

    if (!isVisible) return null;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0, y: 100 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 100 }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                className="fixed bottom-20 left-4 right-4 md:hidden z-[90] p-5 rounded-[2rem] bg-bg-secondary/95 border border-rose-500/20 backdrop-blur-3xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex flex-col gap-4 text-text-primary"
            >
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-accent-primary/10 flex items-center justify-center text-accent-primary shrink-0">
                            <Smartphone size={20} />
                        </div>
                        <div className="space-y-1">
                            <h4 className="font-display font-bold text-sm tracking-tight">Save Zanmi to Home Screen</h4>
                            <p className="text-[11px] text-text-secondary leading-relaxed">
                                Install the app for full-screen immersive chat and reliable connection.
                            </p>
                        </div>
                    </div>
                    <button 
                        onClick={handleDismiss}
                        className="p-1 rounded-full hover:bg-white/10 text-text-muted transition-colors shrink-0"
                    >
                        <X size={16} />
                    </button>
                </div>

                {isIos ? (
                    <div className="p-3.5 rounded-2xl bg-white/3 border border-white/5 space-y-3">
                        <div className="flex items-center gap-2 text-micro font-black uppercase text-accent-primary tracking-widest">
                            <span>How to Install on iOS</span>
                        </div>
                        <ol className="text-[11px] text-text-secondary space-y-2 leading-relaxed pl-1 list-none">
                            <li className="flex items-center gap-2.5">
                                <span className="w-4 h-4 rounded-full bg-accent-primary/20 text-accent-primary flex items-center justify-center text-[9px] font-black shrink-0">1</span>
                                <span>Tap the Share button <Share size={13} className="inline-block text-accent-primary -translate-y-0.5" /> below in Safari.</span>
                            </li>
                            <li className="flex items-center gap-2.5">
                                <span className="w-4 h-4 rounded-full bg-accent-primary/20 text-accent-primary flex items-center justify-center text-[9px] font-black shrink-0">2</span>
                                <span>Select <strong className="text-white">Add to Home Screen</strong> <PlusSquare size={13} className="inline-block text-accent-primary -translate-y-0.5" /> from the menu.</span>
                            </li>
                        </ol>
                    </div>
                ) : (
                    deferredPrompt && (
                        <button
                            onClick={handleInstallAndroid}
                            className="w-full py-3.5 rounded-2xl bg-accent-primary text-white font-black uppercase tracking-widest text-micro hover:bg-accent-secondary active:scale-95 transition-all flex items-center justify-center gap-2"
                        >
                            <Download size={14} />
                            Add to Home Screen
                        </button>
                    )
                )}
            </motion.div>
        </AnimatePresence>
    );
};
