"use client";

import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { UploadCloud, X, Camera, CheckCircle, AlertCircle, Loader2, Sparkles, AlertTriangle } from 'lucide-react';
import { useUserStore } from '@/hooks/useUserStore';
import { saveUserProfile } from '@/lib/user-profile-client';
import { generateUserAvatar } from '@/actions/avatar';
import { cn } from '@/lib/utils';
import { ReferenceImageRequirements } from '@/components/settings/ReferenceImageRequirements';
import {
    REFERENCE_IMAGE_ACCEPT,
    REFERENCE_IMAGE_USER_MESSAGES,
    validateReferenceImageDimensions,
    validateReferenceImageFileMeta,
} from '@/lib/reference-image-requirements';

export const SelfieReferenceManager: React.FC = () => {
    const { metadata, syncAbundance } = useUserStore();
    const [status, setStatus] = useState<'idle' | 'updating' | 'success' | 'error'>('idle');
    const [statusMessage, setStatusMessage] = useState('');
    const [error, setError] = useState('');
    const [mode, setMode] = useState<'upload' | 'generate'>('upload');
    const [avatarPrompt, setAvatarPrompt] = useState('');
    const [avatarGender, setAvatarGender] = useState<'m' | 'f' | 'nb'>('m');
    const fileInputRef = useRef<HTMLInputElement>(null);

    const canonicalAvatarUrl = metadata?.canonical_user_avatar || metadata?.user_reference_avatar_url || null;
    const selfieImageUrl = canonicalAvatarUrl || metadata?.selfie_image || null;

    const userHair = metadata?.user_hair;
    const userFacialHair = metadata?.user_facial_hair;
    const userSkinTone = metadata?.user_skin_tone;
    const userBuild = metadata?.user_build;

    useEffect(() => {
        syncAbundance();
    }, []);

    const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const fileCheck = validateReferenceImageFileMeta(file);
        if (!fileCheck.ok) {
            setError(fileCheck.message);
            setStatus('error');
            return;
        }

        setStatus('updating');
        setStatusMessage('Uploading and processing photo...');
        setError('');
        const reader = new FileReader();
        reader.onload = (event) => {
            if (event.target?.result) {
                const img = new Image();
                img.onerror = () => {
                    setError(REFERENCE_IMAGE_USER_MESSAGES.unreadable);
                    setStatus('error');
                };
                img.onload = async () => {
                    const dimCheck = validateReferenceImageDimensions(img.width, img.height);
                    if (!dimCheck.ok) {
                        setError(dimCheck.message);
                        setStatus('error');
                        return;
                    }
                    try {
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
                        
                        const compressedUrl = canvas.toDataURL('image/jpeg', 0.85);
                        
                        const res = await saveUserProfile({ selfie_image: compressedUrl });
                        if (res.success) {
                            await syncAbundance();
                            setStatus('success');
                            setStatusMessage('Photo updated successfully!');
                        } else {
                            setError(res.error || 'Failed to update photo.');
                            setStatus('error');
                        }
                    } catch (err: any) {
                        setError(err.message || 'Error processing image.');
                        setStatus('error');
                    }
                };
                img.src = event.target.result as string;
            }
        };
        reader.onerror = () => {
            setError('Failed to read image file.');
            setStatus('error');
        };
        reader.readAsDataURL(file);
    };

    const handleGenerate = async () => {
        if (!avatarPrompt.trim()) {
            setError('Please enter a description for your avatar.');
            return;
        }

        setStatus('updating');
        setStatusMessage('Generating your personalized avatar with AI...');
        setError('');
        try {
            const res = await generateUserAvatar(avatarPrompt.trim(), avatarGender);
            if (res.success && res.url) {
                await syncAbundance();
                setStatus('success');
                setStatusMessage('AI avatar generated and set as your likeness anchor!');
            } else {
                setError(res.error || 'Avatar generation failed. Please try again.');
                setStatus('error');
            }
        } catch (err: any) {
            setError(err.message || 'Error generating avatar.');
            setStatus('error');
        }
    };

    const handleDelete = async () => {
        if (!window.confirm("Are you sure you want to delete your profile photo?")) return;
        
        setStatus('updating');
        setStatusMessage('Removing photo...');
        setError('');
        try {
            const res = await saveUserProfile({ selfie_image: null });
            if (res.success) {
                await syncAbundance();
                setStatus('success');
                setStatusMessage('Profile photo removed.');
            } else {
                setError(res.error || 'Failed to delete photo.');
                setStatus('error');
            }
        } catch (err: any) {
            setError(err.message || 'Error deleting photo.');
            setStatus('error');
        }
    };

    return (
        <div className="space-y-8">
            <div className="space-y-2">
                <h3 className="text-heading flex items-center gap-3">
                    <Camera size={20} className="text-accent-primary" />
                    Your Visual Likeness Anchor
                </h3>
                <p className="text-small text-text-secondary italic">
                    Your avatar or photo is used by your companion to visualize you in photos and private moments.
                </p>
            </div>

            {/* Mode selection tabs */}
            <div className="flex gap-2 p-1 bg-surface/50 border border-border/40 rounded-2xl max-w-md">
                <button
                    onClick={() => { setMode('upload'); setError(''); }}
                    className={cn(
                        "flex-1 py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2",
                        mode === 'upload'
                            ? "bg-bg-primary text-text-primary shadow-sm border border-border/40"
                            : "text-text-muted hover:text-text-primary"
                    )}
                >
                    <UploadCloud size={14} />
                    Upload Photo
                </button>
                <button
                    onClick={() => { setMode('generate'); setError(''); }}
                    className={cn(
                        "flex-1 py-2 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2",
                        mode === 'generate'
                            ? "bg-bg-primary text-accent-primary shadow-sm border border-border/40"
                            : "text-text-muted hover:text-text-primary"
                    )}
                >
                    <Sparkles size={14} />
                    Generate with AI
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
                {/* Left side: details & actions */}
                <div className="space-y-4">
                    {mode === 'upload' ? (
                        <>
                            <p className="text-xs text-text-muted leading-relaxed">
                                Upload a clear portrait photo so your companion can see what you look like. Your traits are extracted to personalize your visual bond.
                            </p>
                            <ReferenceImageRequirements compact />

                            <div className="flex gap-4 pt-1">
                                <button
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={status === 'updating'}
                                    className="flex-1 py-3.5 px-5 rounded-2xl bg-surface border border-border/40 text-text-secondary font-bold text-small hover:border-accent-primary/60 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                                >
                                    <UploadCloud size={16} />
                                    {selfieImageUrl ? 'Change Photo' : 'Upload Photo'}
                                </button>
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={handleUpload}
                                    accept={REFERENCE_IMAGE_ACCEPT}
                                    className="hidden"
                                />
                                {selfieImageUrl && (
                                    <button
                                        onClick={handleDelete}
                                        disabled={status === 'updating'}
                                        className="py-3.5 px-5 rounded-2xl bg-danger/10 border border-danger/20 text-danger font-bold text-small hover:bg-danger/20 transition-all disabled:opacity-50 cursor-pointer"
                                    >
                                        Delete
                                    </button>
                                )}
                            </div>
                        </>
                    ) : (
                        <div className="space-y-3.5">
                            <p className="text-xs text-text-muted leading-relaxed">
                                Describe what you look like (or your ideal avatar), and AI will generate your personal likeness anchor.
                            </p>

                            {/* 21+ Advisory Alert */}
                            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-200 text-xs flex items-start gap-2.5">
                                <AlertTriangle size={16} className="shrink-0 text-amber-400 mt-0.5" />
                                <div className="space-y-1">
                                    <p className="font-bold text-amber-300">21+ Avatar Recommendation</p>
                                    <p className="text-[11px] leading-relaxed text-amber-200/90">
                                        Please choose or describe an avatar aged <strong>21 or older</strong>. Choosing a younger appearance runs the risk of looking too young and may be censored by automated filters when generating intimate images.
                                    </p>
                                </div>
                            </div>

                            {/* Gender selector */}
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-bold text-text-muted uppercase tracking-wider">Gender</label>
                                <div className="grid grid-cols-3 gap-2">
                                    {[
                                        { id: 'm', label: 'Male' },
                                        { id: 'f', label: 'Female' },
                                        { id: 'nb', label: 'Non-Binary' },
                                    ].map(g => (
                                        <button
                                            key={g.id}
                                            type="button"
                                            onClick={() => setAvatarGender(g.id as any)}
                                            className={cn(
                                                "py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer",
                                                avatarGender === g.id
                                                    ? "bg-accent-primary text-white border-accent-primary shadow-sm"
                                                    : "bg-surface border-border/40 text-text-secondary hover:text-text-primary hover:border-accent-primary/40"
                                            )}
                                        >
                                            {g.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Description input */}
                            <div className="space-y-1.5">
                                <label className="text-[11px] font-bold text-text-muted uppercase tracking-wider">Appearance Description</label>
                                <textarea
                                    value={avatarPrompt}
                                    onChange={(e) => setAvatarPrompt(e.target.value)}
                                    placeholder="e.g. 26-year-old with short textured brown hair, warm brown eyes, clean-shaven, athletic build, wearing a casual dark jacket..."
                                    rows={3}
                                    className="w-full bg-surface border border-border/40 focus:border-accent-primary rounded-2xl p-3.5 text-xs text-text-primary placeholder:text-text-muted/60 outline-none resize-none transition-all"
                                />
                            </div>

                            <button
                                onClick={handleGenerate}
                                disabled={status === 'updating' || !avatarPrompt.trim()}
                                className="w-full py-3.5 px-5 rounded-2xl bg-accent-primary hover:bg-accent-primary/90 text-white font-bold text-small transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shadow-lg shadow-accent-primary/20"
                            >
                                {status === 'updating' ? (
                                    <>
                                        <Loader2 size={16} className="animate-spin" />
                                        Generating Avatar...
                                    </>
                                ) : (
                                    <>
                                        <Sparkles size={16} />
                                        Generate AI Avatar
                                    </>
                                )}
                            </button>
                        </div>
                    )}

                    {(userHair || userFacialHair || userSkinTone || userBuild) && (
                        <div className="flex flex-wrap gap-2 pt-2">
                            {userHair && (
                                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-surface border border-border/40 text-text-secondary">
                                    💈 {userHair}
                                </span>
                            )}
                            {userFacialHair && (
                                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-surface border border-border/40 text-text-secondary">
                                    🧔 {userFacialHair}
                                </span>
                            )}
                            {userSkinTone && (
                                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-surface border border-border/40 text-text-secondary">
                                    🎨 {userSkinTone}
                                </span>
                            )}
                            {userBuild && (
                                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-surface border border-border/40 text-text-secondary">
                                    💪 {userBuild}
                                </span>
                            )}
                        </div>
                    )}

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
                                className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-small"
                            >
                                <CheckCircle size={16} />
                                {statusMessage || 'Updated successfully!'}
                            </motion.div>
                        )}
                        {status === 'updating' && (
                            <motion.div
                                initial={{ opacity: 0, y: -8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                className="flex items-center gap-3 p-4 rounded-xl bg-accent-primary/10 border border-accent-primary/20 text-accent-primary text-small"
                            >
                                <Loader2 size={16} className="animate-spin" />
                                {statusMessage || 'Processing...'}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Right side: preview */}
                <div className="flex flex-col items-center md:items-end gap-2">
                    {selfieImageUrl ? (
                        <div className="relative w-48 h-48 rounded-3xl overflow-hidden bg-black border border-border shadow-2xl group">
                            <img src={selfieImageUrl} alt="Your profile photo" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                                <span className="text-[10px] uppercase tracking-widest font-black text-white bg-black/60 px-3 py-1.5 rounded-full">
                                    Likeness Anchor
                                </span>
                            </div>
                        </div>
                    ) : (
                        <div className="w-48 h-48 rounded-3xl border border-dashed border-border/60 flex flex-col items-center justify-center text-text-muted gap-2 bg-surface/10">
                            <Camera size={32} className="opacity-40" />
                            <span className="text-[10px] font-black uppercase tracking-widest opacity-40">No Avatar Set</span>
                        </div>
                    )}
                    <span className="text-[10px] text-text-muted font-medium">
                        {selfieImageUrl ? "Active Likeness Anchor" : "Awaiting Photo or AI Generation"}
                    </span>
                </div>
            </div>
        </div>
    );
};
