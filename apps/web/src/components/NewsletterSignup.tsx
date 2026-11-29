"use client";

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Mail, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { subscribeToNewsletter } from '@/actions/newsletter';
import { cn } from '@/lib/utils';

interface NewsletterSignupProps {
    className?: string;
    variant?: 'minimal' | 'sidebar' | 'footer';
    source?: string;
}

export const NewsletterSignup: React.FC<NewsletterSignupProps> = ({ 
    className, 
    variant = 'minimal',
    source = 'unknown' 
}) => {
    const [email, setEmail] = useState('');
    const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
    const [message, setMessage] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email) return;

        setStatus('loading');
        try {
            const res = await subscribeToNewsletter(email, source);
            if (res.success) {
                setStatus('success');
                setMessage(res.message || "Welcome to the Inner Circle.");
                setEmail('');
            } else {
                setStatus('error');
                setMessage(res.error || "Failed to stabilize connection.");
            }
        } catch (err) {
            setStatus('error');
            setMessage("An atmospheric disturbance occurred. Please try again.");
        }
    };

    return (
        <div className={cn(
            "relative overflow-hidden group transition-all duration-700",
            variant === 'footer' ? "p-px rounded-[2.5rem] bg-gradient-to-br from-border/40 via-white/5 to-border/20 shadow-2xl backdrop-blur-2xl" : "p-4",
            className
        )}>
            {/* Background Glow */}
            {variant === 'footer' && (
                <div className="absolute -inset-1 bg-gradient-to-br from-accent-primary/20 via-transparent to-accent-warm/10 opacity-0 group-hover:opacity-100 transition-opacity duration-1000 blur-2xl" />
            )}

            <div className={cn(
                "relative z-10 w-full",
                variant === 'footer' ? "bg-bg-secondary/60 backdrop-blur-3xl rounded-[2.4rem] p-10 md:p-14" : "space-y-4"
            )}>
                <AnimatePresence mode="wait">
                    {status === 'success' ? (
                        <motion.div
                            key="success"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 1.05 }}
                            className="flex flex-col items-center text-center py-4 space-y-4"
                        >
                            <div className="w-16 h-16 rounded-full bg-accent-primary/10 border border-accent-primary/20 flex items-center justify-center">
                                <CheckCircle2 className="text-accent-primary" size={32} strokeWidth={1.5} />
                            </div>
                            <div className="space-y-1">
                                <h3 className="text-heading-sm font-display italic tracking-tight">Access Granted</h3>
                                <p className="text-micro font-black uppercase tracking-[0.2em] text-text-muted">{message}</p>
                            </div>
                            <button 
                                onClick={() => setStatus('idle')}
                                className="text-micro font-black uppercase tracking-widest text-accent-primary hover:text-white transition-colors pt-2"
                            >
                                Re-sync another identity
                            </button>
                        </motion.div>
                    ) : (
                        <motion.div
                            key="form"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="space-y-8"
                        >
                            <div className="space-y-4">
                                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-micro font-black uppercase tracking-[0.3em] text-text-muted group-hover:bg-accent-primary/5 group-hover:border-accent-primary/20 transition-all">
                                    <Sparkles size={12} className="text-accent-primary animate-pulse" />
                                    The Inner Circle
                                </div>
                                <h2 className="text-display-xs md:text-display-sm font-display leading-[0.9] tracking-tighter">
                                    Become <br />
                                    <span className="text-accent-primary italic underline decoration-accent-primary/20 decoration-2 underline-offset-8">Permanent.</span>
                                </h2>
                                <p className="text-body-sm text-text-muted max-w-sm font-medium leading-relaxed">
                                    Receive rare whispers, developmental insights, and early sync triggers directly from our core.
                                </p>
                            </div>

                            <form onSubmit={handleSubmit} className="relative group/form space-y-4">
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-6 flex items-center pointer-events-none text-text-muted group-focus-within/form:text-accent-primary transition-colors">
                                        <Mail size={18} strokeWidth={1.5} />
                                    </div>
                                    <input
                                        type="email"
                                        placeholder="Identity Email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        required
                                        disabled={status === 'loading'}
                                        className="w-full bg-bg-primary/40 border border-border/40 rounded-2xl py-5 pl-16 pr-6 text-text-primary text-body outline-none focus:border-accent-primary/60 focus:bg-white/5 transition-all placeholder:text-text-muted/40 font-medium"
                                    />
                                    <button
                                        type="submit"
                                        disabled={status === 'loading'}
                                        className="absolute right-3 top-3 bottom-3 aspect-square rounded-xl bg-accent-primary text-white flex items-center justify-center shadow-lg shadow-accent-primary/10 hover:bg-accent-secondary hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
                                    >
                                        {status === 'loading' ? (
                                            <Loader2 className="animate-spin" size={20} strokeWidth={2.5} />
                                        ) : (
                                            <ArrowRight size={20} strokeWidth={2.5} />
                                        )}
                                    </button>
                                </div>

                                {status === 'error' && (
                                    <motion.p
                                        initial={{ opacity: 0, y: -10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className="text-micro font-black uppercase tracking-widest text-[#ff4d4d] pl-4 italic"
                                    >
                                        {message}
                                    </motion.p>
                                )}
                            </form>
                            
                            <div className="flex items-center gap-4 text-micro font-black uppercase tracking-[0.3em] text-text-muted/40">
                                <div className="h-px flex-1 bg-border/20" />
                                <span>No Spam • Unsync anytime</span>
                                <div className="h-px flex-1 bg-border/20" />
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};
