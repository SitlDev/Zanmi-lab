"use client";

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { X, Save, Loader2, User, RefreshCw } from 'lucide-react';
import { saveUserProfile, regenerateReferenceAvatarClient } from '@/lib/user-profile-client';
import { useOnboardingStore } from '@/hooks/useOnboardingStore';
import { useUserStore } from '@/hooks/useUserStore';
import { ReferenceImageRequirements } from '@/components/settings/ReferenceImageRequirements';
import {
    REFERENCE_IMAGE_ACCEPT,
    REFERENCE_IMAGE_USER_MESSAGES,
    validateReferenceImageDimensions,
    validateReferenceImageFileMeta,
} from '@/lib/reference-image-requirements';

interface ProfileEditorModalProps {
    isOpen: boolean;
    onClose: () => void;
    initialData: {
        name: string;
        bio: string;
        gender: string;
        user_hobbies: string;
        user_lifestyle: string;
        user_education: string;
        user_spirituality: string;
        user_sexual_experience: string;
        selfie_image?: string | null;
        canonical_reference_url?: string | null;
        user_hair?: string;
        user_facial_hair?: string;
        user_skin_tone?: string;
        user_build?: string;
    };
    onSaveSuccess: () => void;
}

export function ProfileEditorModal({ isOpen, onClose, initialData, onSaveSuccess }: ProfileEditorModalProps) {
    const [formData, setFormData] = useState({ ...initialData });
    const [referenceAvatarUrl, setReferenceAvatarUrl] = useState<string | null>(initialData.canonical_reference_url || null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isRegenerating, setIsRegenerating] = useState(false);
    const [regenSuccess, setRegenSuccess] = useState<string | null>(null);

    const handleRegenerateReference = async () => {
        setIsRegenerating(true);
        setRegenSuccess(null);
        setError(null);
        try {
            const res = await regenerateReferenceAvatarClient({
                selfie_image: formData.selfie_image,
                hair: formData.user_hair,
                facial_hair: formData.user_facial_hair,
                skin_tone: formData.user_skin_tone,
                build: formData.user_build,
                gender: formData.gender
            });
            if (res.success) {
                if (res.url) {
                    setReferenceAvatarUrl(res.url);
                    setFormData(prev => ({ ...prev, canonical_reference_url: res.url }));
                    useOnboardingStore.getState().updateData({
                        userReferenceAvatarUrl: res.url
                    });
                }
                await useUserStore.getState().syncAbundance();
                setRegenSuccess("Reference image regenerated successfully!");
            } else {
                setError(res.error || "Failed to regenerate reference image.");
            }
        } catch (err: any) {
            setError(err.message || "Error regenerating reference image.");
        } finally {
            setIsRegenerating(false);
        }
    };

    React.useEffect(() => {
        if (isOpen) {
            const pending = typeof window !== 'undefined' ? sessionStorage.getItem('zanmi_pending_profile_edit') : null;
            if (pending) {
                try {
                    const parsed = JSON.parse(pending);
                    setFormData({ ...initialData, ...parsed });
                    sessionStorage.removeItem('zanmi_pending_profile_edit');
                    setError(null);
                    return;
                } catch (_) {}
            }
            setFormData({ ...initialData });
            setReferenceAvatarUrl(initialData.canonical_reference_url || null);
            setError(null);
        }
    }, [isOpen, initialData]);

    const handleSelfieUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const fileCheck = validateReferenceImageFileMeta(file);
        if (!fileCheck.ok) {
            setError(fileCheck.message);
            return;
        }
        const reader = new FileReader();
        reader.onload = (event) => {
            if (event.target?.result) {
                const img = new Image();
                img.onerror = () => setError(REFERENCE_IMAGE_USER_MESSAGES.unreadable);
                img.onload = () => {
                    const dimCheck = validateReferenceImageDimensions(img.width, img.height);
                    if (!dimCheck.ok) {
                        setError(dimCheck.message);
                        return;
                    }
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
                    setFormData(prev => ({ ...prev, selfie_image: compressedUrl }));
                };
                img.src = event.target.result as string;
            }
        };
        reader.readAsDataURL(file);
    };

    if (!isOpen) return null;

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            const activeRefUrl = referenceAvatarUrl || formData.canonical_reference_url || initialData.canonical_reference_url || null;

            const payload: any = {
                ...formData,
                canonical_reference_url: activeRefUrl
            };

            const res = await saveUserProfile(payload);
            if (res.success) {
                const finalRefUrl = res.canonical_reference_url || activeRefUrl;
                try {
                    useOnboardingStore.getState().updateData({
                        userName: formData.name,
                        userBio: formData.bio,
                        userGender: (formData.gender as any) || undefined,
                        userHobbies: formData.user_hobbies,
                        userLifestyle: formData.user_lifestyle,
                        userEducation: formData.user_education,
                        userSpirituality: formData.user_spirituality,
                        userSexualExperience: formData.user_sexual_experience,
                        userSelfieUrl: formData.selfie_image || undefined,
                        userReferenceAvatarUrl: finalRefUrl || undefined,
                    });
                    if (res.metadata) {
                        useUserStore.setState(s => ({
                            ...s,
                            metadata: { ...s.metadata, ...res.metadata }
                        }));
                    }
                    await useUserStore.getState().syncAbundance();
                    sessionStorage.removeItem('zanmi_pending_profile_edit');
                } catch (_) {}

                onSaveSuccess();
                onClose();
            } else {
                setError(res.error || "Failed to update profile.");
            }
        } catch (err: any) {
            const errMsg = err?.message || String(err);
            if (errMsg.includes('Server Action') || errMsg.includes('was not found') || errMsg.includes('failed-to-find-server-action')) {
                try {
                    sessionStorage.setItem('zanmi_pending_profile_edit', JSON.stringify(formData));
                } catch (_) {}
                setError("Application updated in background. Refreshing to apply updates...");
                setTimeout(() => {
                    window.location.reload();
                }, 1000);
                return;
            }
            setError(errMsg || "An error occurred.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={onClose} />
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative bg-bg-secondary border border-border w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col z-10"
            >
                <header className="px-8 py-6 border-b border-border flex items-center justify-between">
                    <div>
                        <h3 className="text-heading font-display">Edit Profile</h3>
                        <p className="text-micro text-text-muted uppercase tracking-widest mt-1">Configure your personal detail syncs</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-surface rounded-full transition-colors text-text-secondary hover:text-text-primary">
                        <X size={20} />
                    </button>
                </header>

                <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-8 space-y-6 scrollbar-hide">
                    {error && (
                        <div className="p-4 bg-danger/10 border border-danger/20 text-danger text-small rounded-2xl">
                            {error}
                        </div>
                    )}

                    {/* Visual Identity Anchors: Profile Selfie & AI Reference Preview */}
                    <div className="p-5 rounded-3xl bg-bg-primary/40 border border-border/30 space-y-3">
                        <div className="text-center sm:text-left">
                            <p className="text-xs font-bold text-text-primary">Visual Identity & Likeness Anchors</p>
                            <p className="text-[10px] text-text-muted mt-0.5">Your uploaded selfie directly emphasizes and defines your facial likeness, skin tone, and features in couple scenes and personal photos.</p>
                            <div className="pt-2">
                                <ReferenceImageRequirements compact />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4 pt-1">
                            {/* Source Photo Upload */}
                            <div className="flex flex-col items-center gap-2 p-3 rounded-2xl bg-surface/30 border-2 border-accent-primary/50 text-center">
                                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-surface border border-accent-primary/60 overflow-hidden relative group flex items-center justify-center text-accent-primary shadow-inner">
                                    {formData.selfie_image ? (
                                        <img src={formData.selfie_image} alt="Source Selfie" className="w-full h-full object-cover" />
                                    ) : (
                                        <User size={36} className="text-text-muted" />
                                    )}
                                    <label htmlFor="profile-selfie-upload" className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-[10px] text-white font-bold cursor-pointer transition-opacity duration-300">
                                        Change
                                        <input
                                            id="profile-selfie-upload"
                                            name="selfie_image"
                                            type="file"
                                            accept={REFERENCE_IMAGE_ACCEPT}
                                            onChange={handleSelfieUpload}
                                            className="hidden"
                                        />
                                    </label>
                                </div>
                                <span className="text-xs font-bold text-text-primary flex items-center gap-1">
                                    Profile Selfie
                                    {formData.selfie_image && <span className="text-accent-primary text-[10px]">★</span>}
                                </span>
                                <span className="text-[9px] text-accent-primary font-medium">
                                    {formData.selfie_image ? "Primary Likeness Anchor" : "Click image to upload"}
                                </span>
                            </div>

                            {/* AI Reference Image */}
                            <div className="flex flex-col items-center gap-2 p-3 rounded-2xl bg-surface/30 border border-border/40 text-center relative overflow-hidden">
                                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-surface border border-border/50 overflow-hidden relative flex items-center justify-center text-accent-primary shadow-inner">
                                    {referenceAvatarUrl ? (
                                        <img src={referenceAvatarUrl} alt="AI Reference Avatar" className="w-full h-full object-cover" />
                                    ) : formData.selfie_image ? (
                                        <div className="relative w-full h-full">
                                            <img src={formData.selfie_image} alt="Selfie Fallback" className="w-full h-full object-cover opacity-70" />
                                            <span className="absolute inset-0 bg-black/40 flex items-center justify-center text-[8.5px] font-bold text-white px-1">
                                                Selfie Active
                                            </span>
                                        </div>
                                    ) : (
                                        <User size={36} className="text-text-muted" />
                                    )}
                                </div>
                                <div className="flex items-center gap-1">
                                    <span className="text-xs font-bold text-text-primary">Generation Anchor</span>
                                    {formData.selfie_image && <span className="text-[9px] text-emerald-400">✓ Calibrated</span>}
                                </div>
                                <span className="text-[9px] text-text-muted">
                                    {formData.selfie_image ? "Emphasized in scenes" : "Awaiting selfie"}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label htmlFor="profile-name" className="text-micro font-black uppercase tracking-widest text-text-muted">Display Name</label>
                            <input
                                id="profile-name"
                                name="name"
                                type="text"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                className="w-full bg-bg-primary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small font-bold transition-all"
                                placeholder="Your Name"
                            />
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="profile-gender" className="text-micro font-black uppercase tracking-widest text-text-muted">Gender</label>
                            <select
                                id="profile-gender"
                                name="gender"
                                value={formData.gender}
                                onChange={(e) => {
                                    const newGender = e.target.value;
                                    let updatedFacialHair = formData.user_facial_hair;
                                    if (newGender === 'Female' && /\b(mustache|moustache|beard|stubble|goatee|sideburns|clean-?shaven)\b/i.test(updatedFacialHair || '')) {
                                        updatedFacialHair = '';
                                    }
                                    setFormData({ ...formData, gender: newGender, user_facial_hair: updatedFacialHair });
                                }}
                                className="w-full bg-bg-primary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small font-bold transition-all appearance-none"
                            >
                                <option value="">Select Gender</option>
                                <option value="Male">Male</option>
                                <option value="Female">Female</option>
                                <option value="Non-binary">Non-binary</option>
                            </select>
                        </div>
                    </div>

                    {/* Visual Identity & Physical Appearance Anchor */}
                    {(() => {
                        const isFemale = formData.gender === 'Female';
                        const isNB = formData.gender === 'Non-binary';
                        const hairLabel = isFemale ? 'Hair Style & Length' : isNB ? 'Hair Style & Aesthetic' : 'Hair Style / Baldness';
                        const hairPlaceholder = isFemale ? 'e.g. Long Wavy Brunette, Sleek Blonde Bob, Curly' : isNB ? 'e.g. Medium Shag, Undercut, Long Layers, Buzz' : 'e.g. Completely Bald, Short Fade, Buzz Cut, Curly';
                        const facialLabel = isFemale ? 'Facial Aesthetics & Makeup' : isNB ? 'Facial Grooming & Styling' : 'Mustache / Facial Hair';
                        const facialPlaceholder = isFemale ? 'e.g. Natural / Minimal, Soft Glam, Rosy Blush, No Makeup' : isNB ? 'e.g. Clean-shaven, Light Stubble, Soft Makeup, Natural' : 'e.g. Prominent Mustache, Full Beard, Clean-shaven, Stubble';
                        const skinPlaceholder = isFemale ? 'e.g. Warm Olive, Golden Tan, Fair Porcelain, Rich Deep' : isNB ? 'e.g. Warm Olive, Golden Tan, Fair, Deep Bronze' : 'e.g. Dark Brown, Warm Olive, Tan, Fair';
                        const buildLabel = isFemale ? 'Body / Silhouette' : isNB ? 'Body Silhouette & Build' : 'Build / Physique';
                        const buildPlaceholder = isFemale ? 'e.g. Curvy Hourglass, Slender, Athletic, Petite' : isNB ? 'e.g. Slender, Athletic, Androgynous, Curvy' : 'e.g. Athletic, Muscular, Lean Slender, Broad';
                        const anchorSubtitle = isFemale 
                            ? 'Used to faithfully depict you in single and couple photos (hair styling, makeup/features, skin tone, silhouette)'
                            : isNB
                            ? 'Used to faithfully depict you in single and couple photos (hair style, facial styling, skin tone, silhouette)'
                            : 'Used to faithfully depict you in single and couple photos (hair/baldness, mustache, skin tone, build)';

                        return (
                            <div className="p-5 rounded-3xl bg-bg-primary/40 border border-border/30 space-y-4">
                                <div>
                                    <p className="text-xs font-bold text-text-primary uppercase tracking-wider">Visual Identity Anchor</p>
                                    <p className="text-[10px] text-text-muted mt-0.5">{anchorSubtitle}</p>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label htmlFor="profile-hair" className="text-micro font-black uppercase tracking-widest text-text-muted">{hairLabel}</label>
                                        <input
                                            id="profile-hair"
                                            name="user_hair"
                                            type="text"
                                            value={formData.user_hair || ''}
                                            onChange={(e) => setFormData({ ...formData, user_hair: e.target.value })}
                                            className="w-full bg-bg-primary border border-border/40 p-3.5 rounded-2xl focus:border-accent-primary outline-none text-small font-bold transition-all"
                                            placeholder={hairPlaceholder}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label htmlFor="profile-facial-hair" className="text-micro font-black uppercase tracking-widest text-text-muted">{facialLabel}</label>
                                        <input
                                            id="profile-facial-hair"
                                            name="user_facial_hair"
                                            type="text"
                                            value={formData.user_facial_hair || ''}
                                            onChange={(e) => setFormData({ ...formData, user_facial_hair: e.target.value })}
                                            className="w-full bg-bg-primary border border-border/40 p-3.5 rounded-2xl focus:border-accent-primary outline-none text-small font-bold transition-all"
                                            placeholder={facialPlaceholder}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label htmlFor="profile-skin-tone" className="text-micro font-black uppercase tracking-widest text-text-muted">Skin Tone / Complexion</label>
                                        <input
                                            id="profile-skin-tone"
                                            name="user_skin_tone"
                                            type="text"
                                            value={formData.user_skin_tone || ''}
                                            onChange={(e) => setFormData({ ...formData, user_skin_tone: e.target.value })}
                                            className="w-full bg-bg-primary border border-border/40 p-3.5 rounded-2xl focus:border-accent-primary outline-none text-small font-bold transition-all"
                                            placeholder={skinPlaceholder}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label htmlFor="profile-build" className="text-micro font-black uppercase tracking-widest text-text-muted">{buildLabel}</label>
                                        <input
                                            id="profile-build"
                                            name="user_build"
                                            type="text"
                                            value={formData.user_build || ''}
                                            onChange={(e) => setFormData({ ...formData, user_build: e.target.value })}
                                            className="w-full bg-bg-primary border border-border/40 p-3.5 rounded-2xl focus:border-accent-primary outline-none text-small font-bold transition-all"
                                            placeholder={buildPlaceholder}
                                        />
                                    </div>
                                </div>

                        {formData.selfie_image && (
                            <div className="pt-3 border-t border-border/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                <div className="text-[11px] text-text-muted">
                                    {regenSuccess ? (
                                        <span className="text-emerald-400 font-medium">{regenSuccess}</span>
                                    ) : (
                                        <span>Reference avatar updates automatically on save, or click to regenerate immediately.</span>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={handleRegenerateReference}
                                    disabled={isRegenerating || loading}
                                    className="px-4 py-2 rounded-xl bg-accent-primary/10 border border-accent-primary/30 text-accent-primary text-xs font-bold hover:bg-accent-primary/20 transition-all flex items-center gap-2 shrink-0 disabled:opacity-50"
                                >
                                    <RefreshCw size={13} className={isRegenerating ? 'animate-spin' : ''} />
                                    {isRegenerating ? 'Regenerating...' : 'Regenerate Reference'}
                                </button>
                            </div>
                        )}
                    </div>
                );
            })()}

                    <div className="space-y-2">
                        <label htmlFor="profile-bio" className="text-micro font-black uppercase tracking-widest text-text-muted">Personal Bio</label>
                        <textarea
                            id="profile-bio"
                            name="bio"
                            rows={3}
                            value={formData.bio}
                            onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                            className="w-full bg-bg-primary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small font-bold leading-relaxed transition-all resize-none"
                            placeholder="Share something about yourself..."
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label htmlFor="profile-hobbies" className="text-micro font-black uppercase tracking-widest text-text-muted">Hobbies</label>
                            <input
                                id="profile-hobbies"
                                name="user_hobbies"
                                type="text"
                                value={formData.user_hobbies}
                                onChange={(e) => setFormData({ ...formData, user_hobbies: e.target.value })}
                                className="w-full bg-bg-primary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small font-bold transition-all"
                                placeholder="e.g. Reading, Hiking, Gaming"
                            />
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="profile-lifestyle" className="text-micro font-black uppercase tracking-widest text-text-muted">Lifestyle</label>
                            <input
                                id="profile-lifestyle"
                                name="user_lifestyle"
                                type="text"
                                value={formData.user_lifestyle}
                                onChange={(e) => setFormData({ ...formData, user_lifestyle: e.target.value })}
                                className="w-full bg-bg-primary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small font-bold transition-all"
                                placeholder="e.g. Night owl, Active, Professional"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label htmlFor="profile-education" className="text-micro font-black uppercase tracking-widest text-text-muted">Education</label>
                            <input
                                id="profile-education"
                                name="user_education"
                                type="text"
                                value={formData.user_education}
                                onChange={(e) => setFormData({ ...formData, user_education: e.target.value })}
                                className="w-full bg-bg-primary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small font-bold transition-all"
                                placeholder="e.g. College Graduate, Self-taught"
                            />
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="profile-spirituality" className="text-micro font-black uppercase tracking-widest text-text-muted">Spirituality</label>
                            <input
                                id="profile-spirituality"
                                name="user_spirituality"
                                type="text"
                                value={formData.user_spirituality}
                                onChange={(e) => setFormData({ ...formData, user_spirituality: e.target.value })}
                                className="w-full bg-bg-primary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small font-bold transition-all"
                                placeholder="e.g. Spiritual, Atheist, Devout"
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label htmlFor="profile-intimate-experience" className="text-micro font-black uppercase tracking-widest text-text-muted">Intimate/Relationship Experience</label>
                        <textarea
                            id="profile-intimate-experience"
                            name="user_sexual_experience"
                            rows={2}
                            value={formData.user_sexual_experience}
                            onChange={(e) => setFormData({ ...formData, user_sexual_experience: e.target.value })}
                            className="w-full bg-bg-primary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small font-bold leading-relaxed transition-all resize-none"
                            placeholder="Preferences or relationship priorities..."
                        />
                    </div>

                    <div className="flex justify-end pt-4 border-t border-border/10">
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex items-center gap-2 px-8 py-4 rounded-full bg-accent-primary text-white font-bold hover:bg-accent-secondary hover:-translate-y-0.5 transition-all shadow-lg"
                        >
                            {loading ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                            {loading ? 'Saving...' : 'Save Profile'}
                        </button>
                    </div>
                </form>
            </motion.div>
        </div>
    );
}
