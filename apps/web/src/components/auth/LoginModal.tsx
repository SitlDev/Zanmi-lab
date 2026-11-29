"use client";

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mail, Lock, Sparkles, X } from 'lucide-react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { googleSignInAction } from '@/actions/auth';

interface LoginModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ isOpen, onClose }) => {
    const [email, setEmail]       = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading]   = useState(false);
    const [error, setError]       = useState<string | null>(null);
    const router = useRouter();



    const handleEmailLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        const res = await signIn('credentials', {
            email,
            password,
            redirect: false,
        });
        setLoading(false);
        if (res?.error) {
            setError('Invalid email or password.');
        } else {
            router.push('/app/chat');
            router.refresh();
            onClose();
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-6 sm:p-0">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="absolute inset-0 bg-black/60 backdrop-blur-md"
                    />

                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        className="relative w-full max-w-md bg-[#111] border border-white/10 rounded-[2.5rem] p-8 md:p-10 shadow-2xl overflow-hidden"
                    >
                        <button
                            onClick={onClose}
                            className="absolute top-6 right-6 p-2 rounded-full bg-white/5 border border-white/10 hover:bg-white/10 transition-colors z-10"
                        >
                            <X size={18} />
                        </button>

                        <div className="text-center space-y-4 mb-10">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent-primary/10 text-accent-primary text-[10px] font-black border border-accent-primary/20 uppercase tracking-[0.2em]">
                                <Sparkles size={12} />
                                Welcome Back
                            </div>
                            <h2 className="text-3xl md:text-heading-md font-display leading-tight">
                                Sign in to <span className="text-accent-primary italic">Zanmi.</span>
                            </h2>
                        </div>

                        <div className="space-y-6">
                            {/* Google — server action form avoids client-side fetch cookie loss */}
                            <form action={googleSignInAction.bind(null, '/auth/post-login')}>
                            <button type="submit"
                                className="w-full flex items-center justify-center gap-3 py-4 rounded-2xl bg-white text-black hover:bg-gray-100 transition-all font-black uppercase tracking-widest text-[10px] shadow-lg"
                            >
                                <svg className="w-4 h-4" viewBox="0 0 24 24">
                                    <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                    <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                    <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                                    <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                                </svg>
                                Continue with Google
                            </button>
                            </form>

                            <div className="relative flex items-center justify-center py-2">
                                <div className="absolute inset-0 flex items-center">
                                    <span className="w-full border-t border-white/10" />
                                </div>
                                <div className="relative bg-[#111] px-4">
                                    <span className="text-[10px] uppercase font-black text-white/30 tracking-widest whitespace-nowrap">or use email</span>
                                </div>
                            </div>

                            <form onSubmit={handleEmailLogin} className="space-y-4">
                                <div className="space-y-3">
                                    <div className="relative group">
                                        <Mail size={16} className="absolute left-6 top-1/2 -translate-y-1/2 text-white/20 group-focus-within:text-accent-primary transition-colors" />
                                        <input
                                            type="email"
                                            placeholder="Email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            required
                                            style={{ fontSize: '16px' }}
                                            className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-14 pr-6 text-white text-sm outline-none focus:border-accent-primary/60 transition-all placeholder:text-white/20"
                                        />
                                    </div>
                                    <div className="relative group">
                                        <Lock size={16} className="absolute left-6 top-1/2 -translate-y-1/2 text-white/20 group-focus-within:text-accent-primary transition-colors" />
                                        <input
                                            type="password"
                                            placeholder="Password"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            required
                                            style={{ fontSize: '16px' }}
                                            className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-14 pr-6 text-white text-sm outline-none focus:border-accent-primary/60 transition-all placeholder:text-white/20"
                                        />
                                    </div>
                                </div>

                                {error && (
                                    <p className="text-danger text-[10px] font-black uppercase text-center tracking-widest bg-danger/10 py-2 rounded-lg">{error}</p>
                                )}

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full py-4 rounded-2xl bg-accent-primary text-white font-black uppercase tracking-widest text-[10px] hover:bg-accent-secondary transition-all shadow-lg active:scale-[0.98] disabled:opacity-50"
                                >
                                    {loading ? 'Signing in…' : 'Sign In'}
                                </button>
                            </form>

                            <div className="text-center pt-2">
                                <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest">
                                    New here?{' '}
                                    <button
                                        type="button"
                                        onClick={() => { onClose(); router.push('/auth/login'); }}
                                        className="text-accent-primary hover:underline hover:text-accent-secondary transition-colors"
                                    >
                                        Create account
                                    </button>
                                </p>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
};
