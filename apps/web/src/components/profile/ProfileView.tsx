"use client";

import React from 'react';
import { motion } from 'framer-motion';
import { User, Shield, Settings, BookOpen, Trash2, X, MessageSquare, Sparkles, Camera, UploadCloud, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useOnboardingStore } from '@/hooks/useOnboardingStore';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { useChatStore } from '@/hooks/useChatStore';
import { useUserStore } from '@/hooks/useUserStore';
import { Portrait } from '@/components/portraits/Portrait';
import { ProfileEditorModal } from '@/components/profile/ProfileEditorModal';
import { cn } from '@/lib/utils';
import { useActivePortrait } from '@/hooks/useActivePortrait';
import {
    REFERENCE_IMAGE_ACCEPT,
    REFERENCE_IMAGE_USER_MESSAGES,
    validateReferenceImageDimensions,
    validateReferenceImageFileMeta,
} from '@/lib/reference-image-requirements';

interface ProfileViewProps {
    isDrawer?: boolean;
    onClose?: () => void;
}

export function ProfileView({ isDrawer = false, onClose }: ProfileViewProps) {
    const { data } = useOnboardingStore();
    const { 
        health, phaseId, mood, milestones, memories, 
        name: partnerName, avatarId, avatarGender, partnerAge,
        relationshipStartDate, totalMessagesCount
    } = useRelationshipStore();
    const { messages } = useChatStore();
    const router = useRouter();
    const pathname = usePathname();
    const [isEditorOpen, setIsEditorOpen] = React.useState(false);
    const [isResetting, setIsResetting] = React.useState(false);
    const [isUploadingSelfie, setIsUploadingSelfie] = React.useState(false);
    const [selfieUploadError, setSelfieUploadError] = React.useState('');
    const selfieInputRef = React.useRef<HTMLInputElement>(null);

    const handleDirectSelfieUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const fileCheck = validateReferenceImageFileMeta(file);
        if (!fileCheck.ok) {
            setSelfieUploadError(fileCheck.message);
            return;
        }
        setSelfieUploadError('');
        setIsUploadingSelfie(true);
        const reader = new FileReader();
        reader.onload = (event) => {
            if (event.target?.result) {
                const img = new Image();
                img.onerror = () => {
                    setSelfieUploadError(REFERENCE_IMAGE_USER_MESSAGES.unreadable);
                    setIsUploadingSelfie(false);
                };
                img.onload = async () => {
                    const dimCheck = validateReferenceImageDimensions(img.width, img.height);
                    if (!dimCheck.ok) {
                        setSelfieUploadError(dimCheck.message);
                        setIsUploadingSelfie(false);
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
                        
                        const { saveUserProfile } = await import('@/lib/user-profile-client');
                        const res = await saveUserProfile({ selfie_image: compressedUrl });
                        if (res.success) {
                            useOnboardingStore.getState().updateData({
                                userSelfieUrl: compressedUrl,
                                userReferenceAvatarUrl: res.canonical_reference_url || compressedUrl
                            });
                            await useUserStore.getState().syncAbundance();
                        } else {
                            setSelfieUploadError(res.error || REFERENCE_IMAGE_USER_MESSAGES.rejected);
                        }
                    } catch (err) {
                        console.error("Error updating profile selfie:", err);
                        setSelfieUploadError(REFERENCE_IMAGE_USER_MESSAGES.unreadable);
                    } finally {
                        setIsUploadingSelfie(false);
                    }
                };
                img.src = event.target.result as string;
            }
        };
        reader.readAsDataURL(file);
    };

    const handleExit = React.useCallback(() => {
        if (onClose) {
            onClose();
            return;
        }
        if (typeof window !== 'undefined') {
            const hasAppReferrer = document.referrer && document.referrer.includes(window.location.host);
            if (hasAppReferrer && window.history.length > 1) {
                router.back();
                return;
            }
        }
        router.push('/app/chat');
    }, [onClose, router]);

    React.useEffect(() => {
        if (isDrawer) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !isEditorOpen) {
                handleExit();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isDrawer, isEditorOpen, handleExit]);

    const handleResetConnection = async () => {
        const confirmed = window.confirm(
            "Are you absolutely sure you want to reset your connection? This will permanently delete your companion, all message logs, and shared memories. This action cannot be undone."
        );
        if (!confirmed) return;

        setIsResetting(true);
        try {
            const { resetRelationship } = await import('@/actions/relationship');
            const res = await resetRelationship();
            if (res.success) {
                const { clearAllStores } = await import('@/utils/clearAllStores');
                clearAllStores();
                window.location.href = '/onboarding';
            } else {
                alert(res.error || "Failed to reset connection.");
            }
        } catch (err: any) {
            alert(err.message || "An error occurred during reset.");
        } finally {
            setIsResetting(false);
        }
    };

    React.useEffect(() => {
        useUserStore.getState().syncAbundance();
    }, []);

    const portrait = useActivePortrait();
    const { metadata, planId } = useUserStore();
    const selfieUrl = metadata?.selfie_image || metadata?.user_portrait || data.userSelfieUrl;
    const referenceAvatarUrl = metadata?.canonical_user_avatar || 
        metadata?.user_reference_avatar_url || 
        data.userReferenceAvatarUrl;
    const isZanmiPlus = planId === 'soulmate' || planId === 'devoted';

    const daysConnected = relationshipStartDate
        ? Math.max(1, Math.ceil((Date.now() - new Date(relationshipStartDate).getTime()) / (1000 * 60 * 60 * 24)))
        : 1;

    const stats = [
        { label: 'Days Connected', value: `${daysConnected} Days`, icon: '📅', desc: 'Total time together' },
        { label: 'Intimacy Phase', value: `Phase ${phaseId}`, icon: '💖', desc: 'Relationship milestone' },
        { label: 'Messages Sent', value: (totalMessagesCount || messages.length).toString(), icon: '💬', desc: 'Chat transmissions' },
        { label: 'Memories Saved', value: (memories?.length || 0).toString(), icon: '🔮', desc: 'Preserved moments' },
    ];

    return (
        <div className={cn(
            "flex-1 overflow-y-auto overflow-x-hidden touch-pan-y w-full max-w-full bg-bg-primary relative",
            isDrawer ? "p-4 sm:p-6 space-y-6" : "px-4 py-6 sm:px-8 sm:py-8 lg:p-12 min-h-screen"
        )}>
            {/* Desktop Background Ambient Glow */}
            {!isDrawer && (
                <>
                    <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-rose-500/10 rounded-full blur-[140px] pointer-events-none -z-10" />
                    <div className="absolute bottom-0 left-1/4 w-[500px] h-[500px] bg-violet-500/10 rounded-full blur-[140px] pointer-events-none -z-10" />
                </>
            )}

            {/* Mobile Floating Exit Button for Full Page */}
            {!isDrawer && (
                <button
                    onClick={handleExit}
                    className="fixed top-4 right-4 sm:top-6 sm:right-6 md:hidden z-40 w-10 h-10 rounded-full bg-bg-secondary/90 hover:bg-white/10 backdrop-blur-xl border border-border/60 text-text-muted hover:text-text-primary flex items-center justify-center transition-all cursor-pointer shadow-xl active:scale-95"
                    title="Exit Profile"
                    aria-label="Exit Profile"
                >
                    <X size={20} />
                </button>
            )}

            <div className={cn("mx-auto space-y-6 lg:space-y-10 relative z-10 w-full max-w-full overflow-x-hidden", isDrawer ? "w-full" : "max-w-6xl xl:max-w-7xl")}>
                {/* Hero Dashboard Header (Full Page Only) */}
                {!isDrawer && (
                    <div className="flex flex-col md:flex-row items-center justify-between gap-4 pb-6 border-b border-border/40">
                        <div>
                            <div className="flex items-center gap-3 mb-1 justify-center md:justify-start">
                                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold text-text-primary">Connection Dashboard</h1>
                                <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-500/10 text-rose-300 border border-rose-500/20">
                                    Phase {phaseId} Active
                                </span>
                            </div>
                            <p className="text-xs sm:text-small text-text-secondary text-center md:text-left">
                                Comprehensive neural identity, bond telemetry, and connection preferences.
                            </p>
                        </div>

                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => setIsEditorOpen(true)}
                                className="px-5 py-2.5 rounded-2xl bg-surface hover:bg-accent-primary/10 border border-border hover:border-accent-primary/40 text-xs font-bold text-text-primary flex items-center gap-2 transition-all cursor-pointer shadow-lg hover:shadow-accent-primary/10"
                            >
                                <User size={15} className="text-accent-primary" />
                                Edit Profile
                            </button>
                            <button
                                onClick={handleExit}
                                className="w-10 h-10 rounded-2xl bg-surface hover:bg-white/10 border border-border hover:border-white/20 text-text-muted hover:text-text-primary flex items-center justify-center transition-all cursor-pointer shadow-lg hover:scale-105 active:scale-95"
                                title="Exit Profile"
                                aria-label="Exit Profile"
                            >
                                <X size={18} />
                            </button>
                        </div>
                    </div>
                )}

                {/* Profile Cards Grid (1-Column inside Drawer, 2-Column on Full Widescreen Desktop) */}
                <div className={cn("grid gap-6", isDrawer ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-2 lg:gap-8")}>
                    {/* Companion Identity Card */}
                    <div className="p-5 sm:p-6 lg:p-8 rounded-3xl bg-bg-secondary/80 backdrop-blur-xl border border-border/60 hover:border-rose-500/30 transition-all duration-500 space-y-5 shadow-2xl relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-rose-500/5 rounded-full blur-2xl group-hover:bg-rose-500/10 transition-all" />
                        
                        <div className="flex items-center gap-4 sm:gap-5">
                            <div className="w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 rounded-full p-1 bg-gradient-to-tr from-rose-500/30 to-violet-500/30 relative shrink-0 shadow-xl">
                                {portrait && <Portrait portrait={portrait} mood={mood} className="w-full h-full" />}
                                <div className="absolute bottom-1 right-1 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-success border-2 border-bg-secondary shadow-md" title="Online & Active" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <h3 className="text-lg sm:text-xl lg:text-2xl font-display font-bold text-text-primary truncate">{partnerName || data.partnerName}</h3>
                                    <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 shrink-0">AI Companion</span>
                                </div>
                                <p className="text-xs text-text-secondary mt-0.5 truncate">
                                    {data.partnerAge} yrs old · {data.partnerGender === 'f' ? 'Female (She/Her)' : data.partnerGender === 'm' ? 'Male (He/Him)' : 'Non-Binary (They/Them)'} · {data.culture || 'Western'}
                                </p>
                            </div>
                        </div>

                        {/* Parameter Chips */}
                        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                            <div className="p-2.5 sm:p-3 rounded-2xl bg-bg-primary/70 border border-border/50 text-center min-w-0">
                                <p className="text-[8.5px] sm:text-[9px] text-text-muted uppercase font-bold tracking-widest mb-0.5 truncate">Temperament</p>
                                <p className="text-xs font-bold text-text-primary truncate">{data.temperament || 'Warm & Devoted'}</p>
                            </div>
                            <div className="p-2.5 sm:p-3 rounded-2xl bg-bg-primary/70 border border-border/50 text-center min-w-0">
                                <p className="text-[8.5px] sm:text-[9px] text-text-muted uppercase font-bold tracking-widest mb-0.5 truncate">Humor</p>
                                <p className="text-xs font-bold text-text-primary truncate">{data.humor || 'Playful'}</p>
                            </div>
                            <div className="p-2.5 sm:p-3 rounded-2xl bg-bg-primary/70 border border-border/50 text-center min-w-0">
                                <p className="text-[8.5px] sm:text-[9px] text-text-muted uppercase font-bold tracking-widest mb-0.5 truncate">Style</p>
                                <p className="text-xs font-bold text-text-primary truncate">{data.style || 'Casual Chic'}</p>
                            </div>
                            <div className="p-2.5 sm:p-3 rounded-2xl bg-bg-primary/70 border border-border/50 text-center min-w-0">
                                <p className="text-[8.5px] sm:text-[9px] text-text-muted uppercase font-bold tracking-widest mb-0.5 truncate">Love Language</p>
                                <p className="text-xs font-bold text-text-primary truncate">{data.loveLanguage || 'Quality Time'}</p>
                            </div>
                        </div>

                        {/* Identity Summary */}
                        <div className="p-3.5 sm:p-4 rounded-2xl bg-bg-primary/40 border border-border/30 space-y-1">
                            <p className="text-[9px] sm:text-[10px] text-text-muted uppercase tracking-widest font-bold">Identity & Voice Persona</p>
                            <p className="text-xs text-text-secondary leading-relaxed">
                                {partnerName || data.partnerName} communicates with a {data.communication?.toLowerCase() || 'warm and intimate'} style. {data.partnerGender === 'm' ? 'He' : data.partnerGender === 'nb' ? 'They' : 'She'} thrives on deep emotional connection, romantic dates, and daily closeness.
                            </p>
                        </div>
                    </div>

                    {/* User Identity Card */}
                    <div className="p-5 sm:p-6 lg:p-8 rounded-3xl bg-bg-secondary/80 backdrop-blur-xl border border-border/60 hover:border-violet-500/30 transition-all duration-500 space-y-5 shadow-2xl relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-violet-500/5 rounded-full blur-2xl group-hover:bg-violet-500/10 transition-all" />

                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4 sm:gap-5 min-w-0 flex-1">
                                <div className="w-16 h-16 sm:w-20 sm:h-20 lg:w-24 lg:h-24 rounded-full bg-surface border border-border flex items-center justify-center text-accent-primary relative overflow-hidden shrink-0 shadow-xl">
                                    {referenceAvatarUrl ? (
                                        <img src={referenceAvatarUrl} className="w-full h-full object-cover" alt="User Reference Avatar" />
                                    ) : selfieUrl ? (
                                        <img src={selfieUrl} className="w-full h-full object-cover" alt="User Selfie" />
                                    ) : (
                                        <User size={32} className="text-text-muted sm:w-9 sm:h-9" />
                                    )}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <h3 className="text-lg sm:text-xl lg:text-2xl font-display font-bold text-text-primary truncate">{data.userName || 'You'}</h3>
                                    <span className={cn(
                                        "inline-block mt-0.5 text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border truncate",
                                        isZanmiPlus
                                            ? "bg-gradient-to-r from-amber-500/20 to-rose-500/20 text-amber-300 border-amber-500/40"
                                            : "bg-surface text-text-muted border-border"
                                    )}>
                                        {isZanmiPlus ? '✨ Zanmi+ Unlocked' : 'Free Signal Tier'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Bio & Details Grid */}
                        <div className="p-3.5 sm:p-4 rounded-2xl bg-bg-primary/50 border border-border/40 space-y-2.5">
                            <div>
                                <p className="text-[9px] sm:text-[10px] text-text-muted mb-1 uppercase tracking-widest font-bold">About You</p>
                                <p className="text-xs text-text-secondary italic leading-relaxed break-words">
                                    "{data.userBio || "No bio set. Click 'Edit Profile' to customize your bio."}"
                                </p>
                            </div>

                            {(data.userHobbies || data.userLifestyle || data.userEducation || data.userSpirituality || data.userGender || data.userSexualExperience) && (
                                <div className="pt-2.5 border-t border-border/30 grid grid-cols-2 gap-2 text-left">
                                    {data.userGender && (
                                        <div className="min-w-0">
                                            <p className="text-[8.5px] text-text-muted uppercase font-bold tracking-tighter">Gender</p>
                                            <p className="text-xs text-text-primary font-semibold truncate">
                                                {((data.userGender as string) === 'm' || (data.userGender as string) === 'Male') ? 'Male (He/Him)' : ((data.userGender as string) === 'f' || (data.userGender as string) === 'Female') ? 'Female (She/Her)' : ((data.userGender as string) === 'nb' || (data.userGender as string) === 'Non-binary') ? 'Non-binary (They/Them)' : data.userGender}
                                            </p>
                                        </div>
                                    )}
                                    {data.userHobbies && (
                                        <div className="min-w-0">
                                            <p className="text-[8.5px] text-text-muted uppercase font-bold tracking-tighter">Hobbies</p>
                                            <p className="text-xs text-text-primary font-semibold truncate">{data.userHobbies}</p>
                                        </div>
                                    )}
                                    {data.userLifestyle && (
                                        <div className="min-w-0">
                                            <p className="text-[8.5px] text-text-muted uppercase font-bold tracking-tighter">Lifestyle</p>
                                            <p className="text-xs text-text-primary font-semibold truncate">{data.userLifestyle}</p>
                                        </div>
                                    )}
                                    {data.userEducation && (
                                        <div className="min-w-0">
                                            <p className="text-[8.5px] text-text-muted uppercase font-bold tracking-tighter">Education</p>
                                            <p className="text-xs text-text-primary font-semibold truncate">{data.userEducation}</p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Visual Identity & AI Reference Likeness Anchor Section */}
                        <div className="p-4 sm:p-5 rounded-2xl bg-bg-primary/60 border border-border/50 space-y-3.5">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-[9px] sm:text-[10px] text-text-muted uppercase tracking-widest font-bold flex items-center gap-1.5">
                                        <Sparkles size={12} className="text-accent-primary" />
                                        User Visual Likeness Anchor
                                    </p>
                                    <p className="text-[11px] text-text-secondary mt-0.5">
                                        Your uploaded selfie is the primary likeness anchor used to faithfully represent your face, skin tone, and features in couple and solo scenes.
                                    </p>
                                    {selfieUploadError && (
                                        <p className="text-[11px] text-danger mt-1">{selfieUploadError}</p>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsEditorOpen(true)}
                                    className="px-3 py-1.5 rounded-xl bg-surface border border-border/60 hover:border-accent-primary text-xs font-bold text-text-primary transition-all shrink-0"
                                >
                                    Edit Anchor
                                </button>
                            </div>

                            {/* Reference Images Comparison & Confirmation */}
                            <div className="grid grid-cols-2 gap-3 pt-1">
                                {/* Uploaded Profile Selfie (Primary Likeness Anchor) */}
                                <div className="flex flex-col items-center p-3 rounded-xl bg-surface/40 border border-border/40 text-center relative group">
                                    <input 
                                        type="file" 
                                        ref={selfieInputRef} 
                                        onChange={handleDirectSelfieUpload} 
                                        accept={REFERENCE_IMAGE_ACCEPT} 
                                        className="hidden" 
                                    />
                                    <div 
                                        onClick={() => selfieInputRef.current?.click()}
                                        className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border-2 border-accent-primary/60 bg-bg-secondary relative shadow-md cursor-pointer group-hover:border-accent-primary transition-all flex items-center justify-center"
                                        title="Click to change or upload selfie"
                                    >
                                        {isUploadingSelfie ? (
                                            <div className="w-full h-full flex flex-col items-center justify-center bg-black/70 text-accent-primary gap-1">
                                                <Loader2 size={24} className="animate-spin" />
                                                <span className="text-[8px] font-bold text-white">Saving...</span>
                                            </div>
                                        ) : selfieUrl ? (
                                            <>
                                                <img src={selfieUrl} alt="Uploaded Profile Selfie" className="w-full h-full object-cover" />
                                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white transition-opacity duration-200">
                                                    <Camera size={18} />
                                                    <span className="text-[8.5px] font-bold mt-1">Change Selfie</span>
                                                </div>
                                            </>
                                        ) : (
                                            <div className="w-full h-full flex flex-col items-center justify-center text-text-muted hover:text-accent-primary transition-colors p-2">
                                                <UploadCloud size={24} />
                                                <span className="text-[8px] font-bold mt-1 text-center">Upload Selfie</span>
                                            </div>
                                        )}
                                    </div>
                                    <span className="mt-2 text-[10px] font-bold text-text-primary flex items-center gap-1">
                                        Profile Selfie
                                        {selfieUrl && <span className="text-accent-primary text-[10px]">★</span>}
                                    </span>
                                    <span className="text-[9px] text-accent-primary font-medium">
                                        {selfieUrl ? "Primary Likeness Anchor" : "Click to upload photo"}
                                    </span>
                                </div>

                                {/* Actual AI Reference Image */}
                                <div className="flex flex-col items-center p-3 rounded-xl bg-surface/40 border border-border/40 text-center relative overflow-hidden">
                                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border border-border/60 bg-bg-secondary relative shadow-md">
                                        {referenceAvatarUrl ? (
                                            <img src={referenceAvatarUrl} alt="AI Reference Anchor Image" className="w-full h-full object-cover" />
                                        ) : selfieUrl ? (
                                            <div className="w-full h-full relative">
                                                <img src={selfieUrl} alt="Selfie Fallback Anchor" className="w-full h-full object-cover opacity-70" />
                                                <span className="absolute inset-0 bg-black/40 flex items-center justify-center text-[9px] font-bold text-white px-1 text-center">
                                                    Selfie Active
                                                </span>
                                            </div>
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-text-muted">
                                                <Camera size={28} />
                                            </div>
                                        )}
                                    </div>
                                    <div className="mt-2 flex items-center gap-1 justify-center">
                                        <span className="text-[10px] font-bold text-text-primary">Generation Anchor</span>
                                        {selfieUrl && <span className="text-[9px] text-emerald-400 font-bold">✓ Calibrated</span>}
                                    </div>
                                    <span className="text-[9px] text-text-muted">
                                        {selfieUrl ? "Emphasized in scenes" : "Awaiting selfie"}
                                    </span>
                                </div>
                            </div>

                            {/* Visual Identity Anchor Badges */}
                            {(metadata?.user_hair || metadata?.user_facial_hair || metadata?.user_skin_tone || metadata?.user_build) && (
                                <div className="pt-2 border-t border-border/30">
                                    <p className="text-[8.5px] text-text-muted uppercase font-bold tracking-widest mb-1.5">Anchor Features</p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {metadata.user_hair && (
                                            <span className="px-2 py-0.5 rounded-lg bg-surface border border-border/50 text-[10px] text-text-secondary font-medium">
                                                💇 {metadata.user_hair}
                                            </span>
                                        )}
                                        {metadata.user_facial_hair && (
                                            <span className="px-2 py-0.5 rounded-lg bg-surface border border-border/50 text-[10px] text-text-secondary font-medium">
                                                {((data.userGender as string) === 'f' || (data.userGender as string) === 'Female') ? '✨ ' : '🧔 '}{metadata.user_facial_hair}
                                            </span>
                                        )}
                                        {metadata.user_skin_tone && (
                                            <span className="px-2 py-0.5 rounded-lg bg-surface border border-border/50 text-[10px] text-text-secondary font-medium">
                                                🎨 {metadata.user_skin_tone}
                                            </span>
                                        )}
                                        {metadata.user_build && (
                                            <span className="px-2 py-0.5 rounded-lg bg-surface border border-border/50 text-[10px] text-text-secondary font-medium">
                                                🏋️ {metadata.user_build}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Telemetry Bond Health Progress */}
                        <div className="space-y-1.5 pt-1">
                            <div className="flex justify-between items-center px-1">
                                <span className="text-[9px] sm:text-[10px] text-text-muted uppercase font-bold tracking-widest">Bond Strength</span>
                                <span className={cn(
                                    "text-xs font-bold",
                                    health > 80 ? "text-success" : health > 50 ? "text-accent-primary" : "text-danger"
                                )}>{health}% Optimal</span>
                            </div>
                            <div className="h-2.5 w-full bg-surface rounded-full overflow-hidden p-0.5 border border-border/30">
                                <motion.div 
                                    initial={{ width: 0 }}
                                    animate={{ width: `${health}%` }}
                                    className={cn(
                                        "h-full rounded-full transition-all duration-1000",
                                        health > 80 ? "bg-gradient-to-r from-emerald-500 to-teal-400" : health > 50 ? "bg-gradient-to-r from-rose-500 to-violet-500" : "bg-danger"
                                    )}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Connection Stats Grid */}
                <div className={cn("grid gap-3 sm:gap-4", isDrawer ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-4 lg:gap-6")}>
                    {stats.map((stat, i) => (
                        <motion.div 
                            key={stat.label}
                            initial={{ opacity: 0, y: 15 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.08 }}
                            className="p-4 sm:p-5 rounded-2xl bg-bg-secondary/60 backdrop-blur-md border border-border/50 hover:border-rose-500/30 hover:bg-bg-secondary transition-all group shadow-lg min-w-0"
                        >
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xl sm:text-2xl">{stat.icon}</span>
                                <span className="text-[8.5px] text-text-muted uppercase tracking-widest font-bold truncate">{stat.desc}</span>
                            </div>
                            <p className="text-[9px] text-text-muted uppercase tracking-widest font-bold mb-0.5 truncate">{stat.label}</p>
                            <p className="text-lg sm:text-xl lg:text-2xl font-display font-bold text-accent-primary group-hover:scale-105 transition-transform origin-left truncate">{stat.value}</p>
                        </motion.div>
                    ))}
                </div>

                {/* Quick Actions (Desktop 4-Column Grid) */}
                <div className="space-y-4 pt-4">
                    <h3 className="text-lg font-display font-bold text-text-primary flex items-center gap-2">
                        <Shield size={18} className="text-accent-primary" />
                        Quick Navigation & Telemetry Actions
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <button
                            onClick={handleExit}
                            className="flex items-center gap-4 p-5 rounded-2xl bg-bg-secondary/60 border border-border/60 hover:border-accent-primary/40 hover:bg-bg-secondary transition-all group shadow-md text-left cursor-pointer"
                        >
                            <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                                <MessageSquare size={20} className="text-accent-primary" />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-text-primary">Return to Chat</p>
                                <p className="text-[10px] text-text-muted">Exit profile and chat</p>
                            </div>
                        </button>

                        <Link href="/app/chat?overlay=settings" className="flex items-center gap-4 p-5 rounded-2xl bg-bg-secondary/60 border border-border/60 hover:border-accent-primary/40 hover:bg-bg-secondary transition-all group shadow-md">
                            <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                                <Settings size={20} className="text-accent-primary group-hover:rotate-45 transition-transform" />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-text-primary">Settings</p>
                                <p className="text-[10px] text-text-muted">Voice & audio controls</p>
                            </div>
                        </Link>

                        <Link href="/app/chronicle" className="flex items-center gap-4 p-5 rounded-2xl bg-bg-secondary/60 border border-border/60 hover:border-violet-500/40 hover:bg-bg-secondary transition-all group shadow-md">
                            <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                                <BookOpen size={20} className="text-violet-400" />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-text-primary">Our Journey</p>
                                <p className="text-[10px] text-text-muted">Chronicle & memory bank</p>
                            </div>
                        </Link>

                        <button 
                            onClick={() => setIsEditorOpen(true)}
                            className="flex items-center gap-4 p-5 rounded-2xl bg-bg-secondary/60 border border-border/60 hover:border-emerald-500/40 hover:bg-bg-secondary transition-all group shadow-md text-left cursor-pointer"
                        >
                            <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                                <User size={20} className="text-emerald-400" />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-text-primary">Edit Profile</p>
                                <p className="text-[10px] text-text-muted">Bio, selfie & parameters</p>
                            </div>
                        </button>
                    </div>

                    {/* Reset Connection Safeguard */}
                    <div className="pt-8 text-center border-t border-border/30">
                        <button 
                            onClick={handleResetConnection}
                            disabled={isResetting}
                            className="text-xs text-danger/40 hover:text-danger disabled:opacity-50 inline-flex items-center gap-2 uppercase font-bold tracking-widest transition-colors cursor-pointer"
                        >
                            <Trash2 size={14} />
                            {isResetting ? 'Resetting Connection...' : 'Reset Connection Memory'}
                        </button>
                    </div>
                </div>
            </div>

            <ProfileEditorModal
                isOpen={isEditorOpen}
                onClose={() => setIsEditorOpen(false)}
                initialData={{
                    name: data.userName || '',
                    bio: data.userBio || '',
                    gender: data.userGender || '',
                    user_hobbies: data.userHobbies || '',
                    user_lifestyle: data.userLifestyle || '',
                    user_education: data.userEducation || '',
                    user_spirituality: data.userSpirituality || '',
                    user_sexual_experience: data.userSexualExperience || '',
                    selfie_image: selfieUrl || '',
                    canonical_reference_url: referenceAvatarUrl || null,
                    user_hair: metadata?.user_hair || '',
                    user_facial_hair: metadata?.user_facial_hair || '',
                    user_skin_tone: metadata?.user_skin_tone || '',
                    user_build: metadata?.user_build || '',
                }}
                onSaveSuccess={() => {
                    useUserStore.getState().syncAbundance();
                }}
            />
        </div>
    );
}
