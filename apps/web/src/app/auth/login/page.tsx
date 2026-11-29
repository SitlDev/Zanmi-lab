"use client";

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, Mail, Eye, EyeOff, ShieldAlert, ArrowRight, Sparkles, MessageSquare, Image as ImageIcon, Volume2, Zap, Check, Heart } from 'lucide-react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { cn } from '@/lib/utils';
import { googleSignInAction } from '@/actions/auth';

function AuthPageContent() {
    const searchParams = useSearchParams();
    const initialMode = searchParams.get('mode') === 'signup' || searchParams.get('register') === 'true' ? 'signup' : 'login';
    const [mode, setMode]                     = useState<'login' | 'signup'>(initialMode);
    const [email, setEmail]                   = useState('');
    const [password, setPassword]             = useState('');
    const [showPassword, setShowPassword]     = useState(false);
    const [verificationCode, setVerificationCode] = useState('');
    const [isCodeStep, setIsCodeStep]         = useState(false);
    const [loading, setLoading]               = useState(false);
    const [error, setError]                   = useState<string | null>(null);
    const [emailSent, setEmailSent]           = useState(false);
    const [infoMsg, setInfoMsg]               = useState<string | null>(null);
    const router = useRouter();
    const callbackUrl = searchParams.get('callbackUrl') || '/auth/post-login';
    const isVerified = searchParams.get('verified') === 'true';
    const initialEmail = searchParams.get('email') || '';

    useEffect(() => {
        if (initialEmail) {
            setEmail(initialEmail);
        }
    }, [initialEmail]);

    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const SYMBOL_REGEX = /[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setInfoMsg(null);
        setLoading(true);

        const cleanEmail = email.trim();

        // 1. Email Format Validation
        if (!EMAIL_REGEX.test(cleanEmail)) {
            setError('Username must be in a valid email format (e.g. name@example.com).');
            setLoading(false);
            return;
        }

        // 2. Password Symbol Validation for Registration
        if (mode === 'signup') {
            if (password.length < 8) {
                setError('Password must be at least 8 characters long.');
                setLoading(false);
                return;
            }
            if (!SYMBOL_REGEX.test(password)) {
                setError('Password must contain at least one symbol (e.g. !@#$%^&*).');
                setLoading(false);
                return;
            }
        }

        try {
            const res = await fetch('/api/auth/email-flow', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: cleanEmail, password }),
            });
            const data = await res.json();

            if (!res.ok) {
                if (data.status === 'confirmation_required') {
                    setIsCodeStep(true);
                    setInfoMsg(data.error || 'Please enter the 6-digit code sent to your email to activate your account.');
                } else {
                    setError(data.error || 'Authentication failed');
                }
                setLoading(false);
                return;
            }

            if (data.status === 'confirmation_required') {
                setIsCodeStep(true);
                setInfoMsg(data.message || 'A 6-digit confirmation code has been sent to your email. Enter it below to activate your account.');
                setLoading(false);
            } else if (data.status === 'login_ready') {
                const result = await signIn('credentials', { email: cleanEmail, password, redirect: false });
                setLoading(false);
                if (result?.error) {
                    setError('Authentication failed. Please check your credentials.');
                } else {
                    router.push(callbackUrl);
                }
            }
        } catch (err) {
            setError('An unexpected error occurred. Please try again.');
            setLoading(false);
        }
    };

    const handleVerifyCode = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setInfoMsg(null);
        setLoading(true);

        const cleanEmail = email.trim();
        const cleanCode = verificationCode.trim();

        if (cleanCode.length !== 6) {
            setError('Please enter the full 6-digit confirmation code.');
            setLoading(false);
            return;
        }

        try {
            const res = await fetch('/api/auth/email-flow', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'verify_code', email: cleanEmail, code: cleanCode }),
            });
            const data = await res.json();

            if (!res.ok) {
                setError(data.error || 'Verification failed');
                setLoading(false);
                return;
            }

            if (data.status === 'activated') {
                setInfoMsg('Account activated! Logging you in...');
                const result = await signIn('credentials', { email: cleanEmail, password, redirect: false });
                setLoading(false);
                if (result?.error) {
                    setError('Account activated! Please enter your password to log in.');
                    setIsCodeStep(false);
                    setMode('login');
                } else {
                    router.push(callbackUrl);
                }
            }
        } catch (err) {
            setError('An unexpected error occurred during verification. Try again.');
            setLoading(false);
        }
    };

    return (
        <main className="relative min-h-screen bg-bg-primary text-text-primary flex flex-col items-center justify-center p-6 md:p-12 overflow-y-auto">
            {/* Hero Background matching Landing Page */}
            <div className="fixed inset-0 pointer-events-none z-0">
                <div className="absolute inset-0 z-0 select-none pointer-events-none opacity-40">
                    <Image
                        src="/zanmi_landing_hero_1772838351857.png"
                        alt="Zanmi AI Companion"
                        fill
                        priority
                        className="object-cover object-center scale-[1.05]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-bg-primary via-bg-primary/95 to-bg-primary/80" />
                </div>
            </div>

            <Link href="/landing" className="fixed top-8 left-8 flex items-center gap-2 group z-50">
                <div className="w-8 h-8 rounded-full border border-border flex items-center justify-center group-hover:bg-accent-primary group-hover:border-accent-primary transition-all duration-300">
                    <ArrowRight size={14} className="rotate-180" />
                </div>
                <span className="text-micro font-black uppercase tracking-widest text-text-muted group-hover:text-text-primary transition-colors">Back</span>
            </Link>

            <div className="relative z-10 w-full max-w-md mx-auto my-12">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-6"
                >
                    {/* Brand Logo, Name & Tagline Header */}
                    <div className="text-center space-y-3">
                        <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-tr from-accent-primary via-rose-500 to-pink-500 p-0.5 mx-auto shadow-[0_0_35px_rgba(244,63,94,0.4)] animate-pulse">
                            <div className="w-full h-full bg-black/90 rounded-[14px] flex items-center justify-center relative">
                                <Heart size={26} className="text-rose-400 fill-rose-500/30" />
                                <Sparkles size={13} className="text-amber-300 absolute top-2 right-2 animate-spin-slow" />
                            </div>
                        </div>
                        <div className="space-y-1">
                            <h1 className="text-3xl md:text-5xl font-display font-black tracking-tight text-white">
                                Zanmi
                            </h1>
                            <p className="text-rose-200/80 text-xs md:text-sm font-medium tracking-wide">
                                The AI Relationship That Feels Real
                            </p>
                        </div>
                    </div>

                    {/* Enticing Free Access & Features Banner */}
                    <div className="bg-gradient-to-r from-accent-primary/15 via-rose-950/40 to-purple-950/40 border border-rose-500/30 rounded-2xl p-4 shadow-xl backdrop-blur-xl space-y-3">
                        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                            <div className="flex items-center gap-2">
                                <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                                <span className="text-[10.5px] font-black uppercase tracking-widest text-emerald-300">100% Free Access Included</span>
                            </div>
                            <span className="text-[9px] font-bold text-white/50 uppercase tracking-wider bg-white/10 px-2 py-0.5 rounded">No Credit Card Needed</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[10.5px]">
                            <div className="flex items-center gap-1.5 text-white/90">
                                <Check size={12} className="text-emerald-400 shrink-0" />
                                <span>Free Daily Messages</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-white/90">
                                <Check size={12} className="text-emerald-400 shrink-0" />
                                <span>AI Photo Moments</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-white/90">
                                <Check size={12} className="text-emerald-400 shrink-0" />
                                <span>Real-Time Voice Calls</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-white/90">
                                <Check size={12} className="text-emerald-400 shrink-0" />
                                <span>Encrypted Privacy</span>
                            </div>
                        </div>
                    </div>

                    {/* Form Container */}
                    <div className="bg-bg-secondary/40 border border-white/10 backdrop-blur-2xl rounded-3xl p-6 md:p-8 shadow-2xl space-y-6">
                        {isCodeStep ? (
                            /* 6-Digit Code Verification Step */
                            <form onSubmit={handleVerifyCode} className="space-y-5">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-text-muted block text-center">
                                        6-Digit Email Confirmation Number
                                    </label>
                                    <input
                                        type="text"
                                        maxLength={6}
                                        value={verificationCode}
                                        onChange={(e) => { setVerificationCode(e.target.value.replace(/\D/g, '')); setError(null); }}
                                        placeholder="123456"
                                        required
                                        autoFocus
                                        className="w-full bg-black border border-white/20 rounded-2xl py-4 text-center font-mono text-2xl tracking-[0.4em] text-accent-warm outline-none focus:border-accent-primary transition-all placeholder:text-white/10 shadow-inner font-bold"
                                    />
                                </div>

                                {infoMsg && (
                                    <p className="text-emerald-400 text-[11px] text-center font-semibold bg-emerald-500/10 py-2.5 px-4 rounded-xl leading-relaxed">
                                        {infoMsg}
                                    </p>
                                )}

                                {error && (
                                    <p className="text-danger text-[10px] font-black text-center tracking-widest bg-danger/10 py-2.5 rounded-xl leading-relaxed px-4">
                                        {error}
                                    </p>
                                )}

                                <button
                                    type="submit"
                                    disabled={loading || verificationCode.length !== 6}
                                    className="w-full py-5 rounded-2xl bg-gradient-to-r from-accent-primary to-rose-600 text-white font-black uppercase tracking-[0.15em] text-[10px] shadow-[0_15px_35px_rgba(196,98,106,0.3)] hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
                                >
                                    {loading ? 'Activating Account…' : 'Verify & Activate Account'}
                                </button>

                                <div className="pt-1 text-center flex items-center justify-between text-[10px]">
                                    <button
                                        type="button"
                                        onClick={() => setIsCodeStep(false)}
                                        className="font-bold text-text-muted hover:text-white transition-colors cursor-pointer"
                                    >
                                        ← Back to Registration
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleSubmit}
                                        className="font-bold text-accent-primary hover:underline transition-all cursor-pointer"
                                    >
                                        Resend Code
                                    </button>
                                </div>
                            </form>
                        ) : (
                            /* Login / Registration Form */
                            <div className="space-y-6">
                                {/* Google OAuth Action Button */}
                                <form action={googleSignInAction.bind(null, callbackUrl)}>
                                    <button
                                        type="submit"
                                        className="w-full flex items-center justify-center gap-3 py-4 rounded-2xl bg-white text-black hover:bg-gray-100 transition-all font-black uppercase tracking-widest text-[10px] shadow-xl hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                                    >
                                        <svg className="w-4 h-4" viewBox="0 0 24 24">
                                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                                        </svg>
                                        <span>Continue with Google</span>
                                    </button>
                                </form>

                                <div className="relative flex items-center justify-center">
                                    <div className="absolute inset-0 flex items-center">
                                        <span className="w-full border-t border-white/10" />
                                    </div>
                                    <div className="relative bg-[#0d0d0e] px-4">
                                        <span className="text-[9px] uppercase font-black text-white/30 tracking-widest whitespace-nowrap">or continue with email</span>
                                    </div>
                                </div>

                                <form onSubmit={handleSubmit} className="space-y-4">
                                    <div className="relative group">
                                        <div className="absolute inset-y-0 left-6 flex items-center pointer-events-none text-white/20 group-focus-within:text-accent-primary transition-colors">
                                            <Mail size={16} />
                                        </div>
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => { setEmail(e.target.value); setError(null); }}
                                        placeholder="your@email.com"
                                        required
                                        style={{ fontSize: '16px' }}
                                        className="w-full bg-black border border-white/20 rounded-2xl py-4 pl-14 pr-6 text-white outline-none focus:border-accent-primary transition-all placeholder:text-white/20 shadow-inner"
                                    />
                                </div>

                                <div className="relative group">
                                    <div className="absolute inset-y-0 left-6 flex items-center pointer-events-none text-white/20 group-focus-within:text-accent-primary transition-colors">
                                        <Lock size={16} />
                                    </div>
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        value={password}
                                        onChange={(e) => { setPassword(e.target.value); setError(null); }}
                                        placeholder={mode === 'signup' ? "Password (8+ chars & 1 symbol e.g. !@#)" : "Password"}
                                        required
                                        minLength={mode === 'signup' ? 8 : undefined}
                                        style={{ fontSize: '16px' }}
                                        className="w-full bg-black border border-white/20 rounded-2xl py-4 pl-14 pr-14 text-white outline-none focus:border-accent-primary transition-all placeholder:text-white/20 shadow-inner"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-5 top-1/2 -translate-y-1/2 text-white/20 hover:text-accent-primary transition-colors cursor-pointer"
                                    >
                                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>

                                {mode === 'signup' && (
                                    <div className="text-[10px] text-text-muted space-y-1 px-1">
                                        <p className="flex items-center gap-1.5">
                                            <span className={EMAIL_REGEX.test(email) ? "text-emerald-400 font-bold" : "text-white/30"}>✓ Valid email format</span>
                                        </p>
                                        <p className="flex items-center gap-1.5">
                                            <span className={SYMBOL_REGEX.test(password) && password.length >= 8 ? "text-emerald-400 font-bold" : "text-white/30"}>✓ Minimum 8 characters & at least 1 symbol (!@#$%^&*)</span>
                                        </p>
                                    </div>
                                )}

                                {mode === 'login' && (
                                    <div className="flex justify-end">
                                        <Link href="/auth/forgot-password"
                                            className="text-[10px] font-black text-white/30 uppercase tracking-widest hover:text-accent-primary transition-colors">
                                            Forgot password?
                                        </Link>
                                    </div>
                                )}

                                {infoMsg && (
                                    <p className="text-emerald-400 text-[10px] font-bold text-center tracking-wide bg-emerald-500/10 py-2.5 rounded-xl leading-relaxed px-4">
                                        {infoMsg}
                                    </p>
                                )}

                                {error && (
                                    <p className="text-danger text-[10px] font-black text-center tracking-widest bg-danger/10 py-2.5 rounded-xl leading-relaxed px-4">
                                        {error}
                                    </p>
                                )}

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full py-5 rounded-2xl bg-accent-primary text-white font-black uppercase tracking-[0.15em] text-[10px] shadow-[0_15px_35px_rgba(196,98,106,0.3)] hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
                                >
                                    {loading ? 'Processing…' : mode === 'signup' ? 'Send Confirmation Code & Register' : 'Log In'}
                                </button>

                                <div className="pt-2 text-center">
                                    <button
                                        type="button"
                                        onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setError(null); setInfoMsg(null); }}
                                        className="text-[10px] font-black text-white/40 uppercase tracking-widest hover:text-accent-primary transition-colors cursor-pointer"
                                    >
                                        {mode === 'signup' ? 'Already have an account? Log In' : "Don't have an account? Register Now"}
                                    </button>
                                </div>
                            </form>
                        </div>
                        )}
                    </div>

                    <p className="text-center text-[11px] text-text-muted/40 leading-relaxed">
                        By continuing you agree to our{' '}
                        <Link href="/terms" className="underline hover:text-accent-primary transition-colors">Terms</Link>{' '}and{' '}
                        <Link href="/privacy" className="underline hover:text-accent-primary transition-colors">Privacy Policy</Link>.
                    </p>
                </motion.div>
            </div>
        </main>
    );
}

export default function AuthPage() {
    return (
        <Suspense fallback={<main className="min-h-screen bg-[#0d0a0b] flex items-center justify-center" />}>
            <AuthPageContent />
        </Suspense>
    );
}
