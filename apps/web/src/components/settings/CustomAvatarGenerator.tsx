"use client";

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Loader2, CheckCircle, AlertCircle, RefreshCw, ImageIcon, UploadCloud } from 'lucide-react';
import { generateCustomAvatar } from '@/actions/avatar';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { cn } from '@/lib/utils';

const PROMPT_SUGGESTIONS = [
    'Long dark hair, green eyes, warm smile, olive complexion',
    'Blonde curly hair, blue eyes, freckles, light skin',
    'Short black hair, almond-shaped brown eyes, elegant features',
    'Auburn hair, hazel eyes, soft features, fair skin',
];

export const CustomAvatarGenerator: React.FC = () => {
    const { avatarGender, customAvatarUrl, setCustomAvatarUrl } = useRelationshipStore();
    const [description, setDescription] = useState('');
    const [status, setStatus] = useState<'idle' | 'generating' | 'success' | 'error'>('idle');
    const [error, setError] = useState('');
    const [previewUrl, setPreviewUrl] = useState<string | null>(customAvatarUrl || null);
    const fileInputRef = React.useRef<HTMLInputElement>(null);

    const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            if (event.target?.result) {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const MAX_WIDTH = 800;
                    const MAX_HEIGHT = 800;
                    let width = img.width;
                    let height = img.height;

                    if (width > height) {
                        if (width > MAX_WIDTH) {
                            height = Math.round((height * MAX_WIDTH) / width);
                            width = MAX_WIDTH;
                        }
                    } else {
                        if (height > MAX_HEIGHT) {
                            width = Math.round((width * MAX_HEIGHT) / height);
                            height = MAX_HEIGHT;
                        }
                    }

                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx?.drawImage(img, 0, 0, width, height);
                    
                    const compressedUrl = canvas.toDataURL('image/jpeg', 0.8);
                    setPreviewUrl(compressedUrl);
                    setCustomAvatarUrl(compressedUrl);
                    setStatus('success');
                };
                img.src = event.target.result as string;
            }
        };
        reader.onerror = () => {
            setError('Failed to read file.');
            setStatus('error');
        };
        reader.readAsDataURL(file);
    };

    const handleGenerate = async () => {
        if (!description.trim()) return;
        setStatus('generating');
        setError('');

        const result = await generateCustomAvatar(description, avatarGender);

        if (result.success && result.url) {
            setPreviewUrl(result.url);
            setCustomAvatarUrl(result.url);
            setStatus('success');
        } else {
            setError(result.error || 'Generation failed.');
            setStatus('error');
        }
    };

    return (
        <div className="space-y-8">
            <div className="space-y-2">
                <h3 className="text-heading flex items-center gap-3">
                    <Sparkles size={20} className="text-accent-primary" />
                    Custom Portrait
                </h3>
                <p className="text-small text-text-secondary italic">
                    Describe your partner's appearance and generate a photorealistic portrait.
                </p>
                <div className="p-3.5 rounded-xl bg-accent-primary/10 border border-accent-primary/20 text-xs text-text-secondary flex items-start gap-2.5">
                    <AlertCircle size={16} className="text-accent-primary shrink-0 mt-0.5" />
                    <p className="text-[11px] leading-relaxed">
                        <strong>Advisory (21+ Recommended)</strong>: Pick or describe an avatar that is <strong>21+ years old</strong>. Younger avatars run the risk of looking too young and may be censored when generating images.
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
                {/* Left — input & controls */}
                <div className="space-y-5">
                    <div className="space-y-3">
                        <label className="text-micro font-black text-text-muted uppercase tracking-widest">
                            Description
                        </label>
                        <textarea
                            value={description}
                            onChange={(e) => { setDescription(e.target.value); setStatus('idle'); }}
                            placeholder="Describe hair, eyes, skin tone, facial features, expression..."
                            rows={4}
                            className="w-full p-5 rounded-2xl bg-surface border border-border/40 text-text-primary text-small resize-none focus:outline-none focus:border-accent-primary/60 transition-all placeholder:text-text-muted/40"
                        />
                    </div>

                    {/* Suggestions */}
                    <div className="space-y-2">
                        <p className="text-micro text-text-muted uppercase tracking-widest font-black">Quick Start</p>
                        <div className="flex flex-wrap gap-2">
                            {PROMPT_SUGGESTIONS.map((s) => (
                                <button
                                    key={s}
                                    onClick={() => setDescription(s)}
                                    className="px-3 py-1.5 rounded-xl bg-surface/60 border border-border/30 text-micro text-text-secondary hover:border-accent-primary/40 hover:text-accent-primary transition-all"
                                >
                                    {s.split(',')[0]}…
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Error */}
                    <AnimatePresence>
                        {status === 'error' && (
                            <motion.div
                                initial={{ opacity: 0, y: -8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                className="flex items-center gap-3 p-4 rounded-xl bg-danger/10 border border-danger/20 text-danger text-small"
                            >
                                <AlertCircle size={16} />
                                {error}
                            </motion.div>
                        )}
                        {status === 'success' && (
                            <motion.div
                                initial={{ opacity: 0, y: -8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                className="flex items-center gap-3 p-4 rounded-xl bg-success/10 border border-success/20 text-success text-small"
                            >
                                <CheckCircle size={16} />
                                Portrait applied — your partner now looks exactly how you imagined.
                            </motion.div>
                        )}
                    </AnimatePresence>

                    <button
                        onClick={handleGenerate}
                        disabled={!description.trim() || status === 'generating'}
                        className={cn(
                            "w-full py-5 rounded-full font-black uppercase tracking-[0.15em] text-small transition-all flex items-center justify-center gap-3",
                            status === 'generating'
                                ? "bg-surface border border-border/40 text-text-muted cursor-not-allowed"
                                : description.trim()
                                    ? "bg-accent-primary text-white shadow-[0_15px_35px_rgba(196,98,106,0.3)] hover:scale-[1.02] active:scale-[0.98]"
                                    : "bg-surface border border-border/20 text-text-muted cursor-not-allowed"
                        )}
                    >
                        {status === 'generating' ? (
                            <>
                                <Loader2 size={18} className="animate-spin" />
                                Generating… (~20s)
                            </>
                        ) : previewUrl ? (
                            <>
                                <RefreshCw size={18} />
                                Regenerate Portrait
                            </>
                        ) : (
                            <>
                                <Sparkles size={18} />
                                Generate Portrait
                            </>
                        )}
                    </button>
                    <div className="flex items-center justify-center pt-2">
                        <span className="text-micro text-text-muted/60 uppercase tracking-widest font-black px-4">OR</span>
                    </div>
                    <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        ref={fileInputRef} 
                        onChange={handleUpload} 
                    />
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        disabled={status === 'generating'}
                        className="w-full py-5 rounded-full font-black uppercase tracking-[0.15em] text-small transition-all flex items-center justify-center gap-3 bg-surface border border-border/40 text-text-primary hover:border-accent-primary/50 hover:bg-surface/60 active:scale-[0.98]"
                    >
                        <UploadCloud size={18} />
                        Upload Portrait
                    </button>
                </div>

                {/* Right — preview */}
                <div className="flex justify-center">
                    <div className="w-48 h-64 rounded-[2rem] overflow-hidden border border-border/30 bg-surface/40 flex items-center justify-center relative">
                        {status === 'generating' && (
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-bg-primary/80 backdrop-blur-sm">
                                <Loader2 size={28} className="animate-spin text-accent-primary" />
                                <p className="text-micro text-text-muted font-bold uppercase tracking-widest">Rendering…</p>
                            </div>
                        )}
                        {previewUrl ? (
                            <img
                                src={previewUrl}
                                alt="Custom portrait"
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <div className="flex flex-col items-center gap-3 text-text-muted/30">
                                <ImageIcon size={36} strokeWidth={1} />
                                <p className="text-micro font-bold uppercase tracking-widest text-center px-4">
                                    Your portrait will appear here
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <p className="text-micro text-text-muted/50 italic">
                Generation takes ~20 seconds. The result will be saved and synced across all your devices.
            </p>
        </div>
    );
};
