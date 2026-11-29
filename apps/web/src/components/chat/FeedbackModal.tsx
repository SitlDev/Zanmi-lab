'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, MessageSquare, Send, CheckCircle2, AlertCircle, Sparkles, Bug, Heart } from 'lucide-react';
import { submitUserFeedback } from '@/actions/feedback';

interface FeedbackModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export function FeedbackModal({ isOpen, onClose }: FeedbackModalProps) {
    const [category, setCategory] = useState<'general' | 'feature' | 'bug' | 'companion'>('general');
    const [comment, setComment] = useState('');
    const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
    const [errorMessage, setErrorMessage] = useState('');

    const handleClose = (e?: React.MouseEvent | React.TouchEvent) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        if (typeof window !== 'undefined') {
            if (window.scrollX !== 0) window.scrollTo({ left: 0 });
            if (document.documentElement.scrollLeft !== 0) document.documentElement.scrollLeft = 0;
            if (document.body.scrollLeft !== 0) document.body.scrollLeft = 0;
        }
        onClose();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!comment.trim()) return;

        setStatus('submitting');
        setErrorMessage('');

        const res = await submitUserFeedback(comment, category);

        if (res.success) {
            setStatus('success');
            setTimeout(() => {
                setComment('');
                setStatus('idle');
                handleClose();
            }, 2000);
        } else {
            setStatus('error');
            setErrorMessage(res.error || 'Failed to submit feedback.');
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={handleClose}
                        onTouchEnd={handleClose}
                        className="fixed inset-0 bg-black/60 backdrop-blur-md z-50"
                    />

                    {/* Drawer Clipping Container */}
                    <div className="fixed inset-0 z-50 pointer-events-none overflow-hidden flex justify-end">
                        <motion.div
                            initial={{ x: '100%', opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: '100%', opacity: 0 }}
                            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                            onClick={(e) => e.stopPropagation()}
                            onTouchEnd={(e) => e.stopPropagation()}
                            className="pointer-events-auto h-full w-full sm:w-[480px] bg-[#120d10] border-l border-white/10 flex flex-col shadow-2xl p-5 md:p-8 overflow-y-auto relative"
                        >
                        {/* Background glow */}
                        <div className="absolute top-0 right-0 w-64 h-64 bg-accent-primary/10 rounded-full blur-3xl pointer-events-none" />

                        {/* Header */}
                        <div className="flex items-center justify-between pb-6 border-b border-white/10 relative z-10 shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-2xl bg-accent-primary/10 border border-accent-primary/20 flex items-center justify-center text-accent-primary">
                                    <MessageSquare size={18} />
                                </div>
                                <div>
                                    <h3 className="font-display italic text-lg text-white">Share Your Feedback</h3>
                                    <p className="text-[10px] text-text-muted uppercase tracking-wider">Help shape the future of Zanmi</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={handleClose}
                                onTouchEnd={handleClose}
                                className="p-2 rounded-full hover:bg-white/10 text-text-muted hover:text-white transition-colors cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Success State */}
                        {status === 'success' ? (
                            <div className="py-12 text-center space-y-4 relative z-10 my-auto">
                                <motion.div
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                    className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto"
                                >
                                    <CheckCircle2 size={32} />
                                </motion.div>
                                <h4 className="font-display italic text-xl text-white">Feedback Received!</h4>
                                <p className="text-xs text-text-muted max-w-xs mx-auto leading-relaxed">
                                    Thank you for helping us improve Zanmi. Our engineering team reviews all feedback directly.
                                </p>
                            </div>
                        ) : (
                            <form onSubmit={handleSubmit} className="space-y-6 pt-6 relative z-10 flex-1 flex flex-col justify-between">
                                <div className="space-y-6">
                                    {/* Category Selector */}
                                    <div className="space-y-2">
                                        <label className="text-[9px] font-black uppercase tracking-widest text-text-secondary block">
                                            Feedback Category
                                        </label>
                                        <div className="grid grid-cols-2 gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setCategory('general')}
                                                className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all cursor-pointer ${category === 'general' ? 'bg-accent-primary/20 border-accent-primary text-white' : 'bg-white/5 border-white/5 text-text-muted hover:text-white'}`}
                                            >
                                                <Sparkles size={14} className={category === 'general' ? 'text-accent-primary' : ''} />
                                                General Feedback
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setCategory('bug')}
                                                className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all cursor-pointer ${category === 'bug' ? 'bg-accent-primary/20 border-accent-primary text-white' : 'bg-white/5 border-white/5 text-text-muted hover:text-white'}`}
                                            >
                                                <Bug size={14} className={category === 'bug' ? 'text-accent-primary' : ''} />
                                                Report a Bug
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setCategory('feature')}
                                                className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all cursor-pointer ${category === 'feature' ? 'bg-accent-primary/20 border-accent-primary text-white' : 'bg-white/5 border-white/5 text-text-muted hover:text-white'}`}
                                            >
                                                <Sparkles size={14} className={category === 'feature' ? 'text-amber-400' : ''} />
                                                Feature Request
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setCategory('companion')}
                                                className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all cursor-pointer ${category === 'companion' ? 'bg-accent-primary/20 border-accent-primary text-white' : 'bg-white/5 border-white/5 text-text-muted hover:text-white'}`}
                                            >
                                                <Heart size={14} className={category === 'companion' ? 'text-rose-400' : ''} />
                                                Companion & Chat
                                            </button>
                                        </div>
                                    </div>

                                    {/* Comment Input */}
                                    <div className="space-y-2">
                                        <label htmlFor="feedback-comment" className="text-[9px] font-black uppercase tracking-widest text-text-secondary block">
                                            Your Feedback or Request
                                        </label>
                                        <textarea
                                            id="feedback-comment"
                                            name="feedbackComment"
                                            value={comment}
                                            onChange={(e) => setComment(e.target.value)}
                                            placeholder="Describe your experience, report an issue, or suggest a feature..."
                                            rows={5}
                                            required
                                            className="w-full bg-bg-primary border border-white/10 rounded-2xl p-4 text-xs text-white placeholder:text-text-muted outline-none focus:border-accent-primary/60 transition-all resize-none leading-relaxed"
                                        />
                                    </div>

                                    {/* Error Alert */}
                                    {status === 'error' && (
                                        <div className="p-3 rounded-xl bg-danger/10 border border-danger/20 flex items-center gap-2 text-xs text-danger">
                                            <AlertCircle size={14} className="shrink-0" />
                                            <span>{errorMessage}</span>
                                        </div>
                                    )}
                                </div>

                                {/* Submit Button */}
                                <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10 shrink-0">
                                    <button
                                        type="button"
                                        onClick={handleClose}
                                        onTouchEnd={handleClose}
                                        className="px-5 py-2.5 rounded-xl border border-white/10 text-xs font-bold text-text-muted hover:text-white transition-colors cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={status === 'submitting' || !comment.trim()}
                                        className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-accent-primary to-accent-secondary hover:brightness-110 text-white text-xs font-black uppercase tracking-widest transition-all shadow-lg shadow-accent-primary/25 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                                    >
                                        {status === 'submitting' ? (
                                            <span>Submitting...</span>
                                        ) : (
                                            <>
                                                <Send size={14} />
                                                <span>Send Feedback</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        )}
                    </motion.div>
                    </div>
                </>
            )}
        </AnimatePresence>
    );
}
