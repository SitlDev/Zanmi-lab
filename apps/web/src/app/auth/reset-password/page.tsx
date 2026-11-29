"use client";

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { Lock, Eye, EyeOff, ShieldAlert, ArrowRight, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';

function ResetPasswordForm() {
    const searchParams = useSearchParams();
    const token = searchParams.get('token');
    const router = useRouter();

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

    const SYMBOL_REGEX = /[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/;

    if (!token) {
        return (
            <div className="space-y-6 text-center py-4">
                <div className="w-14 h-14 rounded-full bg-danger/10 border border-danger/20 text-danger flex items-center justify-center mx-auto">
                    <ShieldAlert size={28} />
                </div>
                <div className="space-y-2">
                    <h2 className="text-sm font-bold text-white">Invalid or Missing Reset Link</h2>
                    <p className="text-xs text-white/50 leading-relaxed px-2">
                        This password reset token is invalid, missing, or expired. Please request a new reset link.
                    </p>
                </div>
                <Link
                    href="/auth/forgot-password"
                    className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-gradient-to-tr from-accent-primary to-accent-secondary text-white text-xs font-black uppercase tracking-wider shadow-[0_10px_30px_rgba(196,98,106,0.3)] hover:scale-[1.02] transition-all"
                >
                    Request New Reset Link
                </Link>
            </div>
        );
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (password.length < 8) {
            setError('Password must be at least 8 characters long.');
            return;
        }

        if (!SYMBOL_REGEX.test(password)) {
            setError('Password must contain at least 1 special symbol (!@#$%^&*).');
            return;
        }

        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }

        setLoading(true);
        try {
            const res = await fetch('/api/auth/reset-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token, password }),
            });

            const data = await res.json();
            if (!res.ok) {
                setError(data.error || 'Failed to reset password.');
            } else {
                setSuccess(true);
            }
        } catch (err: any) {
            setError('An unexpected network error occurred. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            {error && (
                <div className="p-3.5 bg-danger/10 border border-danger/20 rounded-2xl flex items-center gap-3 text-danger text-xs animate-in fade-in slide-in-from-top-2">
                    <ShieldAlert size={16} className="shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {success ? (
                <div className="space-y-6 text-center py-2 animate-in fade-in zoom-in-95">
                    <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                        <CheckCircle2 size={28} />
                    </div>
                    <div className="space-y-2">
                        <h2 className="text-sm font-bold text-white">Password Reset Complete!</h2>
                        <p className="text-xs text-white/60 leading-relaxed px-2">
                            Your password has been updated successfully. You can now sign in with your new password.
                        </p>
                    </div>
                    <Link
                        href="/auth/login"
                        className="w-full flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-gradient-to-tr from-accent-primary to-accent-secondary text-white text-xs font-black uppercase tracking-wider shadow-[0_10px_30px_rgba(196,98,106,0.3)] hover:scale-[1.02] transition-all"
                    >
                        <span>Sign In Now</span>
                        <ArrowRight size={14} />
                    </Link>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block ml-1">
                            New Password
                        </label>
                        <div className="relative">
                            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30" size={18} />
                            <input
                                type={showPassword ? 'text' : 'password'}
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                className="w-full bg-white/5 border border-white/10 rounded-2xl py-3.5 pl-11 pr-11 text-xs text-white placeholder:text-white/20 focus:outline-none focus:border-accent-primary/50 focus:ring-1 focus:ring-accent-primary/50 transition-all"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 transition-colors"
                            >
                                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>

                        {password.length > 0 && (
                            <div className="text-[10px] space-y-1 mt-2 pl-1">
                                <p className={password.length >= 8 ? "text-emerald-400 font-bold" : "text-white/30"}>
                                    {password.length >= 8 ? '✓' : '○'} Minimum 8 characters
                                </p>
                                <p className={SYMBOL_REGEX.test(password) ? "text-emerald-400 font-bold" : "text-white/30"}>
                                    {SYMBOL_REGEX.test(password) ? '✓' : '○'} At least 1 special symbol (!@#$%^&*)
                                </p>
                            </div>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase tracking-widest text-white/40 block ml-1">
                            Confirm New Password
                        </label>
                        <div className="relative">
                            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30" size={18} />
                            <input
                                type={showPassword ? 'text' : 'password'}
                                required
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder="••••••••"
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
                            <span className="animate-pulse">Updating Password...</span>
                        ) : (
                            <>
                                <span>Reset Password</span>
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
                            <span>Back to Sign In</span>
                        </Link>
                    </div>
                </form>
            )}
        </>
    );
}

export default function ResetPasswordPage() {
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
                    <h1 className="text-xl font-bold text-white tracking-tight">Set New Password</h1>
                    <p className="text-xs text-white/50 leading-relaxed max-w-xs mx-auto">
                        Enter your new password below to update your account credentials.
                    </p>
                </div>

                {/* Form Card */}
                <motion.div
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="glass-card p-6 sm:p-8 rounded-[2.5rem] border border-white/10 shadow-2xl backdrop-blur-2xl space-y-6"
                >
                    <Suspense fallback={
                        <div className="text-center py-6 text-xs text-white/40 animate-pulse">
                            Loading security credentials...
                        </div>
                    }>
                        <ResetPasswordForm />
                    </Suspense>
                </motion.div>
            </div>
        </main>
    );
}
