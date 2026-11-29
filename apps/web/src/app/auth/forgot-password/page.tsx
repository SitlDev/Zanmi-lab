"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { Mail, ShieldAlert, ArrowRight, CheckCircle2, ArrowLeft } from 'lucide-react';

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successMsg, setSuccessMsg] = useState<string | null>(null);

    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setSuccessMsg(null);

        const cleanEmail = email.trim();
        if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
            setError('Please enter a valid email address.');
            return;
        }

        setLoading(true);
        try {
            const res = await fetch('/api/auth/forgot-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: cleanEmail }),
            });

            const data = await res.json();
            if (!res.ok) {
                setError(data.error || 'Failed to request password reset.');
            } else {
                setSuccessMsg(data.message || 'If an account exists for this email, a reset link has been sent.');
            }
        } catch (err: any) {
            setError('An unexpected network error occurred. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="min-h-screen bg-[#0d0a0b] text-text-primary flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
            {/* Background Glow Effects */}
            <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-accent-primary/10 rounded-full blur-[140px] pointer-events-none" />
            <div className="absolute bottom-1/4 right-1/4 w-[350px] h-[350px] bg-accent-secondary/10 rounded-full blur-[120px] pointer-events-none" />

            <div className="w-full max-w-md space-y-8 relative z-10">
                {/* Header Logo */}
                <div className="text-center space-y-3">
                    <Link href="/" className="inline-block hover:scale-105 transition-transform">
                        <div className="flex items-center justify-center gap-3">
                            <Image src="/icon.svg" alt="Zanmi Logo" width={44} height={44} className="drop-shadow-[0_0_20px_rgba(196,98,106,0.5)]" />
                            <span className="font-display text-2xl font-bold tracking-tight text-white">Zanmi</span>
                        </div>
                    </Link>
                    <h1 className="text-xl font-bold text-white tracking-tight">Forgot Password</h1>
                    <p className="text-xs text-white/50 leading-relaxed max-w-xs mx-auto">
                        Enter your registered email address and we'll send you instructions to reset your password.
                    </p>
                </div>

                {/* Form Card */}
                <motion.div
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="glass-card p-6 sm:p-8 rounded-[2.5rem] border border-white/10 shadow-2xl backdrop-blur-2xl space-y-6"
                >
                    {error && (
                        <div className="p-3.5 bg-danger/10 border border-danger/20 rounded-2xl flex items-center gap-3 text-danger text-xs animate-in fade-in slide-in-from-top-2">
                            <ShieldAlert size={16} className="shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    {successMsg ? (
                        <div className="space-y-6 text-center py-2 animate-in fade-in zoom-in-95">
                            <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                                <CheckCircle2 size={28} />
                            </div>
                            <div className="space-y-2">
                                <h2 className="text-sm font-bold text-white">Check Your Email</h2>
                                <p className="text-xs text-white/60 leading-relaxed px-2">
                                    {successMsg}
                                </p>
                            </div>
                            <Link
                                href="/auth/login"
                                className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-white/5 hover:bg-white/10 text-white text-xs font-bold uppercase tracking-wider border border-white/10 transition-all"
                            >
                                <ArrowLeft size={14} />
                                Back to Sign In
                            </Link>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-5">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block ml-1">
                                    Email Address
                                </label>
                                <div className="relative">
                                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30" size={18} />
                                    <input
                                        type="email"
                                        required
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="name@example.com"
                                        className="w-full bg-white/5 border border-white/10 rounded-2xl py-3.5 pl-11 pr-4 text-xs text-white placeholder:text-white/20 focus:outline-none focus:border-accent-primary/50 focus:ring-1 focus:ring-accent-primary/50 transition-all"
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-4 rounded-full bg-gradient-to-tr from-accent-primary to-accent-secondary text-white font-black text-xs uppercase tracking-widest shadow-[0_10px_30px_rgba(196,98,106,0.3)] hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 disabled:pointer-events-none flex items-center justify-center gap-2"
                            >
                                {loading ? (
                                    <span className="animate-pulse">Sending Reset Link...</span>
                                ) : (
                                    <>
                                        <span>Send Reset Link</span>
                                        <ArrowRight size={14} />
                                    </>
                                )}
                            </button>

                            <div className="text-center pt-2">
                                <Link
                                    href="/auth/login"
                                    className="text-[11px] font-bold text-white/40 hover:text-white transition-colors inline-flex items-center gap-1.5"
                                >
                                    <ArrowLeft size={12} />
                                    <span>Remember your password? Sign In</span>
                                </Link>
                            </div>
                        </form>
                    )}
                </motion.div>
            </div>
        </main>
    );
}
