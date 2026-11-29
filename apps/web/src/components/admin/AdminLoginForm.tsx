"use client";

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, ArrowRight, ShieldAlert } from 'lucide-react';
import { loginAdmin } from '@/actions/admin-auth';
import { useRouter } from 'next/navigation';

export default function AdminLoginForm() {
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        
        try {
            const res = await loginAdmin(password);
            if (res.success) {
                // Force a hard refresh to re-evaluate the layout server component
                window.location.reload();
            } else {
                setError(res.error || 'Access denied');
            }
        } catch (err) {
            setError('An error occurred');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-bg-primary flex items-center justify-center p-4">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-md bg-[#0a0708] border border-white/10 rounded-2xl p-8 shadow-2xl relative overflow-hidden"
            >
                {/* Decorative glow */}
                <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-accent-primary via-accent-secondary to-accent-primary" />
                <div className="absolute -top-24 -right-24 w-48 h-48 bg-accent-primary/20 blur-[100px] rounded-full pointer-events-none" />

                <div className="flex flex-col items-center text-center mb-8">
                    <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-4">
                        <ShieldAlert className="text-accent-primary w-8 h-8" />
                    </div>
                    <h1 className="text-2xl font-display font-bold text-white mb-2">Restricted Area</h1>
                    <p className="text-text-muted text-sm">Please enter the admin password to proceed.</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                <Lock className="h-5 w-5 text-white/40" />
                            </div>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-12 pr-4 text-white placeholder-white/30 focus:outline-none focus:border-accent-primary focus:ring-1 focus:ring-accent-primary transition-all"
                                placeholder="Admin Password"
                                required
                            />
                        </div>
                        {error && (
                            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-400 text-xs mt-2 ml-1 font-medium">
                                {error}
                            </motion.p>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={loading || !password}
                        className="w-full relative group overflow-hidden rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <div className="relative z-10 flex items-center justify-center gap-2 py-3 px-4 font-bold text-white">
                            {loading ? 'Verifying...' : 'Unlock Access'}
                            {!loading && <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />}
                        </div>
                    </button>
                </form>
            </motion.div>
        </div>
    );
}
