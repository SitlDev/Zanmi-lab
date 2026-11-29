"use client";

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAgeVerification } from '../../hooks/useAgeVerification';
import { MIN_USER_AGE } from '@/lib/age-policy';
import { ShieldCheck, Check, Calendar, AlertCircle } from 'lucide-react';
import Link from 'next/link';

export const AgeGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { isVerified, isLoaded } = useAgeVerification();
    const [localChecking, setLocalChecking] = useState(true);
    const [confirmed, setConfirmed] = useState(false);
    const [birthMonth, setBirthMonth] = useState('01');
    const [birthDay, setBirthDay] = useState('01');
    const [birthYear, setBirthYear] = useState('2000');
    const [error, setError] = useState('');

    useEffect(() => {
        if (isLoaded) {
            setLocalChecking(false);
            return;
        }

        const run = async () => {
            try {
                const res = await fetch('/api/auth/session');
                const session = await res.json();

                if (session && session.user) {
                    const { useAgeVerification } = await import('@/hooks/useAgeVerification');
                    await useAgeVerification.getState().loadFromDB();
                } else {
                    useAgeVerification.setState({ isLoaded: true });
                }
            } catch {
                useAgeVerification.setState({ isLoaded: true });
            } finally {
                setLocalChecking(false);
            }
        };

        run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (isLoaded) {
            setLocalChecking(false);
        }
    }, [isLoaded]);

    if (localChecking || !isLoaded) return null;

    if (isVerified) return <>{children}</>;

    const currentYear = new Date().getFullYear();
    const years = Array.from({ length: 90 }, (_, i) => (currentYear - MIN_USER_AGE - i).toString());
    const months = [
        { val: '01', label: 'January' },
        { val: '02', label: 'February' },
        { val: '03', label: 'March' },
        { val: '04', label: 'April' },
        { val: '05', label: 'May' },
        { val: '06', label: 'June' },
        { val: '07', label: 'July' },
        { val: '08', label: 'August' },
        { val: '09', label: 'September' },
        { val: '10', label: 'October' },
        { val: '11', label: 'November' },
        { val: '12', label: 'December' },
    ];
    const days = Array.from({ length: 31 }, (_, i) => (i + 1).toString().padStart(2, '0'));

    const handleEnter = async () => {
        if (!confirmed) {
            setError('Please check the confirmation box to verify your age.');
            return;
        }

        const dobStr = `${birthYear}-${birthMonth}-${birthDay}`;
        const { verify } = useAgeVerification.getState();
        const result = await verify(dobStr);

        if (result.verified) {
            const birthDate = new Date(dobStr);
            const today = new Date();
            let age = today.getFullYear() - birthDate.getFullYear();
            const m = today.getMonth() - birthDate.getMonth();
            if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
                age--;
            }
            try {
                const { useOnboardingStore } = await import('@/hooks/useOnboardingStore');
                useOnboardingStore.getState().updateData({ userAge: age });
            } catch (e) {
                // Ignore if onboarding store not loaded yet
            }
        } else if (result.error === 'INVALID_DOB') {
            setError('Please select a valid date of birth.');
        } else if (result.error === 'UNDER_MIN_AGE') {
            setError(`You must be ${MIN_USER_AGE} or older to use Zanmi.`);
        } else if (result.error === 'UNAUTHORIZED') {
            setError('Your session expired. Please sign in again.');
        } else {
            setError('We could not verify your age right now. Please try again.');
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-bg-primary/95 backdrop-blur-3xl overflow-hidden p-4">
            <div className="glow-orb top-[-10%] left-[-10%] opacity-50 scale-150 pointer-events-none" />
            <div className="glow-orb bottom-[-10%] right-[-10%] opacity-30 scale-150 pointer-events-none" />

            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 30 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                className="w-full max-w-lg p-8 sm:p-10 text-center glass-card rounded-[40px] relative z-10 border-white/10 shadow-2xl space-y-6"
            >
                <div className="flex justify-center">
                    <div className="w-16 h-16 rounded-2xl bg-accent-primary/20 border border-accent-primary/30 text-accent-primary flex items-center justify-center shadow-[0_0_40px_rgba(196,98,106,0.2)]">
                        <ShieldCheck size={36} strokeWidth={1.5} />
                    </div>
                </div>

                <div className="space-y-2">
                    <h1 className="text-2xl sm:text-3xl font-bold font-display text-text-primary tracking-tight">{MIN_USER_AGE}+ Age Verification Required</h1>
                    <p className="text-xs text-text-secondary max-w-sm mx-auto leading-relaxed">
                        Zanmi contains mature conversational AI and personalized media. You must be {MIN_USER_AGE} or older to use Zanmi. Please confirm your date of birth before entry.
                    </p>
                </div>

                <div className="space-y-5 max-w-md mx-auto">
                    {/* Date of Birth Selection */}
                    <div className="space-y-2 text-left">
                        <label className="text-[10px] font-black uppercase tracking-widest text-text-muted flex items-center gap-1.5 ml-1">
                            <Calendar size={12} className="text-accent-primary" />
                            <span>Select Your Date of Birth</span>
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                            {/* Month */}
                            <select
                                value={birthMonth}
                                onChange={(e) => { setBirthMonth(e.target.value); setError(''); }}
                                className="bg-bg-secondary/60 border border-white/10 rounded-xl px-3 py-3 text-xs text-white focus:outline-none focus:border-accent-primary/50"
                            >
                                {months.map((m) => (
                                    <option key={m.val} value={m.val} className="bg-bg-secondary text-white">{m.label}</option>
                                ))}
                            </select>

                            {/* Day */}
                            <select
                                value={birthDay}
                                onChange={(e) => { setBirthDay(e.target.value); setError(''); }}
                                className="bg-bg-secondary/60 border border-white/10 rounded-xl px-3 py-3 text-xs text-white focus:outline-none focus:border-accent-primary/50"
                            >
                                {days.map((d) => (
                                    <option key={d} value={d} className="bg-bg-secondary text-white">Day {parseInt(d, 10)}</option>
                                ))}
                            </select>

                            {/* Year */}
                            <select
                                value={birthYear}
                                onChange={(e) => { setBirthYear(e.target.value); setError(''); }}
                                className="bg-bg-secondary/60 border border-white/10 rounded-xl px-3 py-3 text-xs text-white focus:outline-none focus:border-accent-primary/50"
                            >
                                {years.map((y) => (
                                    <option key={y} value={y} className="bg-bg-secondary text-white">{y}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Affirmation Checkbox */}
                    <button
                        type="button"
                        onClick={() => { setConfirmed(!confirmed); setError(''); }}
                        className="w-full flex items-center gap-3.5 p-4 rounded-2xl border border-white/10 bg-bg-secondary/30 hover:border-accent-primary/40 transition-all group text-left"
                    >
                        <div className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all ${
                            confirmed
                                ? 'bg-accent-primary border-accent-primary'
                                : 'border-white/30 group-hover:border-accent-primary/60'
                        }`}>
                            {confirmed && <Check size={12} className="text-white" strokeWidth={3} />}
                        </div>
                        <span className="text-xs text-text-secondary leading-snug">
                            I solemnly affirm I am <strong className="text-white">{MIN_USER_AGE} years of age or older</strong> and agree to the platform terms.
                        </span>
                    </button>

                    <AnimatePresence mode="wait">
                        {error && (
                            <motion.div
                                initial={{ opacity: 0, y: -8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                className="p-3 rounded-xl bg-danger/10 border border-danger/20 text-danger text-xs flex items-center justify-center gap-2"
                            >
                                <AlertCircle size={14} />
                                <span>{error}</span>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Submit Button */}
                    <button
                        onClick={handleEnter}
                        className="w-full py-4 rounded-full bg-gradient-to-tr from-accent-primary to-accent-secondary text-white font-black text-xs uppercase tracking-[0.2em] shadow-[0_10px_30px_rgba(196,98,106,0.3)] hover:scale-[1.02] active:scale-[0.98] transition-all"
                    >
                        Verify & Enter Zanmi
                    </button>
                </div>

                <div className="pt-4 border-t border-white/5 text-[10px] text-text-muted space-x-2">
                    <Link href="/terms" className="hover:text-accent-primary transition-colors">Terms of Service</Link>
                    <span>•</span>
                    <Link href="/privacy" className="hover:text-accent-primary transition-colors">Privacy Policy</Link>
                </div>
            </motion.div>
        </div>
    );
};
