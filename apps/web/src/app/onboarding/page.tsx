"use client";

import React, { useState, useEffect, useRef } from 'react';
import { AgeGate } from '@/components/onboarding/AgeGate';
import { getOnboardingAvatars, isHiddenOnboardingAvatarId } from '@zanmi/core/types/portrait';
import { MIN_COMPANION_AGE, MAX_COMPANION_AGE } from '@/lib/age-policy';
import { motion, AnimatePresence } from 'framer-motion';
import { useOnboardingStore } from '@/hooks/useOnboardingStore';
import { PortraitGrid } from '@/components/onboarding/PortraitGrid';
import { ChevronLeft, ChevronRight, Check, UploadCloud, X, ImageIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { fbTrack } from '@/components/analytics/MetaPixel';
import { cn } from '@/lib/utils';
import { getRelationshipHistory, manifestPartner } from '@/actions/relationship';
import { generateCustomAvatar } from '@/actions/avatar';
import { Sparkles } from 'lucide-react';
import { ReferenceImageRequirements } from '@/components/settings/ReferenceImageRequirements';
import {
    REFERENCE_IMAGE_ACCEPT,
    REFERENCE_IMAGE_USER_MESSAGES,
    validateReferenceImageDimensions,
    validateReferenceImageFileMeta,
} from '@/lib/reference-image-requirements';

// ─── Streamlined 4-step flow — Step 5 (Inner Life) lives in Settings post-chat
const STEPS = ["Vitality", "Visuals", "Personality", "About You"];

export default function OnboardingPage() {
    const { step, data, updateData, nextStep, prevStep } = useOnboardingStore();
    const [isManifesting, setIsManifesting] = useState(false);
    const [checking, setChecking] = useState(true);
    // Multi-companion: /onboarding?new=1 adds another companion without touching the current one.
    const [newCompanion, setNewCompanion] = useState(false);

    // Meta pixel: count a new signup once per browser (no-op until the pixel ID is set).
    useEffect(() => {
        try {
            if (!localStorage.getItem('zanmi_fb_reg')) {
                fbTrack('CompleteRegistration');
                localStorage.setItem('zanmi_fb_reg', '1');
            }
        } catch { /* ignore */ }
    }, []);
    const [selfieError, setSelfieError] = useState('');
    const userSelfieInputRef = useRef<HTMLInputElement>(null);
    const router = useRouter();

    const [customDesc, setCustomDesc] = useState('');
    const [isGeneratingAvatar, setIsGeneratingAvatar] = useState(false);
    const [avatarGenError, setAvatarGenError] = useState('');

    const handleGenerateAvatar = async () => {
        setIsGeneratingAvatar(true);
        setAvatarGenError('');
        try {
            const res = await generateCustomAvatar(customDesc, data.partnerGender || 'f');
            if (res.success && res.url) {
                updateData({
                    customAvatarUrl: res.url,
                    partnerPortrait: {
                        id: 'custom',
                        gender: data.partnerGender || 'f',
                        skin: 'medium',
                        hair: 'custom',
                        hairStyle: 'custom',
                        features: 'classic',
                        name: data.partnerName || 'Companion',
                        imageUrl: res.url,
                        career: 'Custom Companion',
                        goal: 'Custom Companion',
                        lifeStory: 'Created specifically for you.'
                    }
                });
            } else {
                setAvatarGenError(res.error || 'Generation failed.');
            }
        } catch (e: any) {
            setAvatarGenError(e.message || 'Generation error.');
        } finally {
            setIsGeneratingAvatar(false);
        }
    };

    const handleSelfieUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setSelfieError('');
        const fileCheck = validateReferenceImageFileMeta(file);
        if (!fileCheck.ok) {
            setSelfieError(fileCheck.message);
            return;
        }
        const reader = new FileReader();
        reader.onload = (event) => {
            if (event.target?.result) {
                const img = new Image();
                img.onerror = () => setSelfieError(REFERENCE_IMAGE_USER_MESSAGES.unreadable);
                img.onload = () => {
                    const dimCheck = validateReferenceImageDimensions(img.width, img.height);
                    if (!dimCheck.ok) {
                        setSelfieError(dimCheck.message);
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
                    updateData({ userSelfieUrl: compressedUrl });
                };
                img.src = event.target.result as string;
            }
        };
        reader.onerror = () => {
            setSelfieError('Failed to read image file.');
        };
        reader.readAsDataURL(file);
    };

    useEffect(() => {
        const checkPartner = async () => {
            try {
                if (new URLSearchParams(window.location.search).get('new') === '1') {
                    // Keep everything about the user; start the companion part fresh.
                    const st = useOnboardingStore.getState();
                    const d: any = st.data;
                    const keep: Record<string, any> = {};
                    for (const k of Object.keys(d)) if (k.startsWith('user')) keep[k] = d[k];
                    st.clearData();
                    st.updateData(keep);
                    setNewCompanion(true);
                    setChecking(false);
                    return;
                }
                const history = await getRelationshipHistory();
                if (history?.partner) {
                    router.replace('/app');
                } else {
                    setChecking(false);
                }
            } catch (err) {
                setChecking(false);
            }
        };
        checkPartner();
    }, [router]);

    const ages = Array.from({ length: MAX_COMPANION_AGE - MIN_COMPANION_AGE + 1 }, (_, i) => MIN_COMPANION_AGE + i); // 25 to 99

    if (checking) {
        return (
            <main className="min-h-screen bg-bg-primary flex items-center justify-center">
                <div className="text-center space-y-4">
                    <div className="w-8 h-8 border-2 border-accent-primary border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-micro font-black uppercase tracking-widest text-text-muted">Synchronizing neural link...</p>
                </div>
            </main>
        );
    }

    const isStepValid = () => {
        switch (step) {
            // Only block if name is empty or age invalid
            case 1: return data.partnerName.trim().length > 0 && data.partnerAge >= MIN_COMPANION_AGE;
            // Must pick a portrait — it anchors the whole visual identity (and it must still be selectable)
            case 2: return !!data.partnerPortrait && !isHiddenOnboardingAvatarId(data.partnerPortrait.id);
            // Personality: always valid — defaults are pre-selected in store
            case 3: return true;
            // About You: requires name AND explicit gender selection
            case 4: return data.userName.trim().length > 0 && !!data.userGender;
            default: return true;
        }
    };

    // ─── Steps ─────────────────────────────────────────────────────────────────
    const renderStep = () => {
        switch (step) {

            // ── Step 1: Vitality ────────────────────────────────────────────────
            case 1:
                return (
                    <div className="space-y-10 animate-in max-w-md mx-auto">
                        <div className="text-center space-y-3 px-4">
                            <h2 className="text-display font-display">Identity.</h2>
                            <p className="text-text-secondary text-base italic leading-relaxed">How shall your partner be known?</p>
                        </div>

                        <div className="space-y-6 glass-card p-6 sm:p-10 rounded-[2.5rem] sm:rounded-[3rem]">
                            <div className="space-y-3">
                                <label className="text-micro font-bold text-text-secondary px-1 uppercase block">Partner's Name</label>
                                <input
                                    type="text"
                                    value={data.partnerName}
                                    onChange={(e) => updateData({ partnerName: e.target.value })}
                                    placeholder="e.g. Aria"
                                    autoFocus
                                    className="field-input w-full p-6 rounded-2xl placeholder:opacity-20"
                                />
                            </div>

                            <div className="space-y-3">
                                <label className="text-micro font-bold text-text-secondary px-1 uppercase block">Partner's Age</label>
                                <div className="relative">
                                    <select
                                        value={data.partnerAge >= MIN_COMPANION_AGE ? data.partnerAge : ""}
                                        onChange={(e) => updateData({ partnerAge: Math.max(MIN_COMPANION_AGE, parseInt(e.target.value) || MIN_COMPANION_AGE) })}
                                        className="field-input w-full p-4 pr-8 rounded-2xl appearance-none cursor-pointer text-sm font-semibold bg-bg-secondary"
                                    >
                                        <option value="" disabled>Select Age</option>
                                        {ages.map((age) => (
                                            <option key={age} value={age}>{age}</option>
                                        ))}
                                    </select>
                                    <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-muted">▾</div>
                                </div>
                            </div>

                        </div>
                    </div>
                );

            // ── Step 2: Visuals ─────────────────────────────────────────────────
            case 2:
                return (
                    <div className="space-y-8 animate-in">
                        <div className="text-center space-y-3">
                            <h2 className="text-display font-display">Appearance.</h2>
                            <p className="text-text-secondary text-body">Choose the physical traits of your partner.</p>
                        </div>

                        <PortraitGrid
                            gender={data.partnerGender || 'f'}
                            age={Math.max(data.partnerAge || MIN_COMPANION_AGE, MIN_COMPANION_AGE)}
                            onGenderChange={(g) => {
                                const defaultList = getOnboardingAvatars(g, Math.max(data.partnerAge || MIN_COMPANION_AGE, MIN_COMPANION_AGE));
                                const defaultPortrait = defaultList?.[0] || undefined;
                                updateData({ partnerGender: g, partnerPortrait: defaultPortrait });
                            }}
                            selectedId={data.partnerPortrait?.id}
                            onSelect={(p) => updateData({ partnerPortrait: p })}
                        />

                        {/* Custom Avatar Generator */}
                        <div className="max-w-2xl mx-auto glass-card p-6 sm:p-8 rounded-[2.5rem] border border-border/20 space-y-4">
                            <div className="flex items-center gap-2">
                                <Sparkles className="text-accent-primary" size={16} />
                                <h3 className="text-xs font-black uppercase tracking-wider text-text-primary">Create Custom AI Portrait (Included)</h3>
                            </div>
                            <p className="text-[11px] text-text-secondary leading-relaxed">
                                Describe your partner's face, hair style, clothing, and background. Our generator will manifest them instantly.
                            </p>
                            <div className="p-3 rounded-xl bg-accent-primary/10 border border-accent-primary/20 text-xs text-text-secondary flex items-start gap-2">
                                <Sparkles size={14} className="text-accent-primary shrink-0 mt-0.5" />
                                <p className="text-[11px] leading-relaxed">
                                    <strong>Recommendation</strong>: Pick or describe an avatar that is <strong>21+ years old</strong>. A younger avatar runs the risk of looking too young and may be censored when generating images.
                                </p>
                            </div>
                            
                            <div className="space-y-4">
                                <textarea
                                    value={customDesc}
                                    onChange={(e) => setCustomDesc(e.target.value)}
                                    placeholder={data.partnerGender === 'm' ? "e.g. A handsome man with light hazel eyes, dark wavy hair, wearing a cozy oversized knit sweater, in a warm lit cabin library" : data.partnerGender === 'nb' ? "e.g. An androgynous person with light hazel eyes, stylish layered hair, wearing a cozy oversized sweater" : "e.g. A woman with light hazel eyes, wavy auburn hair, wearing a cozy oversized knit sweater, in a warm lit cabin library"}
                                    rows={2}
                                    className="w-full text-small bg-black/40 border border-border/40 rounded-2xl p-4 focus:outline-none focus:border-accent-primary/50 text-text-primary resize-none placeholder:opacity-30"
                                />
                                <button
                                    onClick={handleGenerateAvatar}
                                    disabled={isGeneratingAvatar || !customDesc.trim()}
                                    className="w-full py-4 rounded-2xl bg-accent-primary/20 hover:bg-accent-primary/30 border border-accent-primary/30 hover:border-accent-primary/50 text-accent-primary text-small font-bold transition-all disabled:opacity-40"
                                >
                                    {isGeneratingAvatar ? 'Manifesting Portrait...' : 'Generate custom AI portrait'}
                                </button>
                            </div>

                            {avatarGenError && (
                                <p className="text-[10px] text-danger font-semibold bg-danger/10 rounded-lg p-2 text-center">
                                    {avatarGenError}
                                </p>
                            )}

                            {data.customAvatarUrl && (
                                <div className="mt-4 pt-4 border-t border-border/10 flex items-center gap-4">
                                    <div className="w-16 h-16 rounded-2xl overflow-hidden border border-accent-primary/30 shrink-0">
                                        <img src={data.customAvatarUrl} className="w-full h-full object-cover" />
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-xs font-bold text-text-primary">Custom AI Portrait Generated</p>
                                        <p className="text-[10px] text-text-muted mt-0.5">Currently selected as your partner's visual identity.</p>
                                    </div>
                                    <button
                                        onClick={() => {
                                            updateData({
                                                partnerPortrait: {
                                                    id: 'custom',
                                                    gender: data.partnerGender || 'f',
                                                    skin: 'medium',
                                                    hair: 'custom',
                                                    hairStyle: 'custom',
                                                    features: 'classic',
                                                    name: data.partnerName || 'Companion',
                                                    imageUrl: data.customAvatarUrl!,
                                                    career: 'Custom Companion',
                                                    goal: 'Custom Companion',
                                                    lifeStory: 'Created specifically for you.'
                                                }
                                            });
                                        }}
                                        className={cn(
                                            "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all",
                                            data.partnerPortrait?.id === 'custom'
                                                ? "bg-accent-primary text-white"
                                                : "bg-surface border border-border/20 text-text-secondary hover:text-text-primary"
                                        )}
                                    >
                                        {data.partnerPortrait?.id === 'custom' ? 'Selected' : 'Select'}
                                    </button>
                                </div>
                            )}
                        </div>

                        {data.partnerPortrait && (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="max-w-2xl mx-auto glass-card p-8 rounded-[2.5rem] space-y-4 border border-accent-primary/20"
                            >
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-black text-accent-primary uppercase tracking-widest">Career</p>
                                        <p className="text-small font-semibold">{data.partnerPortrait.career}</p>
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-black text-accent-primary uppercase tracking-widest">Goal</p>
                                        <p className="text-small font-semibold italic">"{data.partnerPortrait.goal}"</p>
                                    </div>
                                    <div className="space-y-1 sm:col-span-2">
                                        <p className="text-[10px] font-black text-accent-primary uppercase tracking-widest">History & Background</p>
                                        <p className="text-small text-text-secondary leading-relaxed">{data.partnerPortrait.lifeStory}</p>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </div>
                );

            // ── Step 3: Personality & Values (merged) ───────────────────────────
            case 3: {
                const personalityOpts = {
                    temperament:   ['Calm', 'Energetic', 'Stoic', 'Empathetic', 'Bold', 'Reserved'],
                    humor:         ['Witty', 'Sarcastic', 'Goofy', 'Dry', 'Literary', 'Kind'],
                    communication: ['Direct', 'Soft-spoken', 'Deep Diver', 'Expressive', 'Patient', 'Incisive'],
                };
                const loveLanguages = ['Words of Affirmation', 'Quality Time', 'Physical Touch', 'Acts of Service', 'Gifts'];
                const cultures = ['Urban/Modern', 'Traditional', 'Academic', 'Creative/Alt', 'Cyberpunk', 'Nomadic'];

                return (
                    <div className="space-y-10 animate-in max-w-3xl mx-auto">
                        <div className="text-center space-y-3">
                            <h2 className="text-display font-display">Personality.</h2>
                            <p className="text-text-secondary text-body">Defaults are already set — customize any you'd like, or just continue.</p>
                        </div>

                        {(['temperament', 'humor', 'communication'] as const).map((trait) => (
                            <div key={trait} className="space-y-4">
                                <label className="text-micro text-accent-primary px-1 font-black uppercase tracking-widest">{trait}</label>
                                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5 sm:gap-3">
                                    {personalityOpts[trait].map((opt) => (
                                        <button key={opt} onClick={() => updateData({ [trait]: opt })}
                                            className={cn(
                                                "w-full sm:w-auto px-4 sm:px-7 py-3 rounded-2xl border transition-all text-[13px] sm:text-small font-semibold",
                                                data[trait] === opt
                                                    ? "border-accent-primary bg-accent-primary text-white shadow-lg shadow-accent-primary/20"
                                                    : "border-border/40 bg-bg-secondary hover:border-accent-primary/40"
                                            )}>
                                            {opt}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}

                        <div className="border-t border-border/30 pt-8 space-y-8">
                            <div className="space-y-4">
                                <label className="text-micro text-accent-primary px-1 font-black uppercase tracking-widest">Love Language</label>
                                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5 sm:gap-3">
                                    {loveLanguages.map((opt) => (
                                        <button key={opt} onClick={() => updateData({ loveLanguage: opt })}
                                            className={cn(
                                                "w-full sm:w-auto px-4 sm:px-7 py-3 rounded-2xl border transition-all text-[13px] sm:text-small font-semibold",
                                                data.loveLanguage === opt
                                                    ? "border-accent-primary bg-accent-primary text-white shadow-lg"
                                                    : "border-border/40 bg-bg-secondary hover:border-accent-primary/40"
                                            )}>
                                            {opt}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-4">
                                <label className="text-micro text-accent-primary px-1 font-black uppercase tracking-widest">Social Background</label>
                                <div className="flex flex-wrap gap-3">
                                    {cultures.map((opt) => (
                                        <button key={opt} onClick={() => updateData({ culture: opt })}
                                            className={cn(
                                                "px-7 py-3.5 rounded-2xl border transition-all text-small font-semibold",
                                                data.culture === opt
                                                    ? "border-accent-primary bg-accent-primary text-white shadow-lg"
                                                    : "border-border/40 bg-bg-secondary hover:border-accent-primary/40"
                                            )}>
                                            {opt}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                );
            }

            // ── Step 4: About You ───────────────────────────────────────────────
            case 4:
                return (
                    <div className="space-y-10 animate-in max-w-lg mx-auto">
                        <div className="text-center space-y-3">
                            <h2 className="text-display font-display">About You.</h2>
                            <p className="text-text-secondary text-body">
                                Just your name — everything else is optional.
                            </p>
                        </div>

                        <div className="space-y-6 glass-card p-10 rounded-[3rem]">
                            <div className="space-y-3">
                                <label className="text-micro font-bold text-text-secondary px-1 uppercase">Your Name</label>
                                <input
                                    type="text"
                                    value={data.userName}
                                    onChange={(e) => updateData({ userName: e.target.value })}
                                    placeholder="Your Name"
                                    autoFocus
                                    style={{ fontSize: '16px' }}
                                    className="field-input w-full p-6 rounded-2xl placeholder:opacity-20 bg-black text-white"
                                />
                            </div>

                            <div className="space-y-4">
                                <div className="flex items-center justify-between px-1">
                                    <label className="text-micro font-bold text-text-secondary uppercase">
                                        Your Gender <span className="text-accent-primary font-black">*</span>
                                    </label>
                                    <span className="text-micro font-bold text-accent-primary uppercase tracking-wider">Required</span>
                                </div>
                                <div className="grid grid-cols-3 gap-2.5">
                                    {(['m', 'f', 'nb'] as const).map((g) => (
                                        <button
                                            key={g}
                                            type="button"
                                            onClick={() => updateData({ userGender: g })}
                                            className={cn(
                                                "p-4 rounded-xl border transition-all text-[13px] font-bold text-center",
                                                data.userGender === g
                                                    ? "border-accent-primary bg-accent-primary/15 text-accent-primary shadow-lg shadow-accent-primary/10 ring-1 ring-accent-primary"
                                                    : "border-border/40 bg-bg-secondary hover:border-accent-primary/40 text-text-secondary"
                                            )}>
                                            {g === 'm' ? 'Male' : g === 'f' ? 'Female' : 'Non-binary'}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-3">
                                <div className="flex items-center justify-between px-1">
                                    <label className="text-micro font-bold text-text-secondary uppercase">Your Intentions</label>
                                    <span className="text-micro text-text-muted italic">(optional)</span>
                                </div>
                                <textarea
                                    value={data.userBio}
                                    onChange={(e) => updateData({ userBio: e.target.value })}
                                    placeholder="What are you looking for? (skip if you'd rather just start)"
                                    className="field-input w-full p-5 h-24 rounded-2xl resize-none placeholder:opacity-20 text-small"
                                />
                            </div>

                            <div className="space-y-4 pt-4 border-t border-border/20">
                                <div className="flex items-center justify-between px-1">
                                    <label className="text-micro font-bold text-text-secondary uppercase">Selfie Reference Photo</label>
                                    <span className="text-micro text-text-muted italic">(optional)</span>
                                </div>
                                
                                {data.userSelfieUrl ? (
                                    <div className="flex items-center gap-5 p-4 rounded-2xl bg-bg-secondary border border-border/40">
                                        <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-black shrink-0 border border-border">
                                            <img src={data.userSelfieUrl} alt="Selfie preview" className="w-full h-full object-cover" />
                                            <button
                                                type="button"
                                                onClick={() => updateData({ userSelfieUrl: '' })}
                                                className="absolute -top-1 -right-1 p-1 bg-black/80 hover:bg-danger text-white rounded-bl-lg transition-colors"
                                            >
                                                <X size={12} />
                                            </button>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-xs font-bold text-text-primary">Selfie Uploaded</p>
                                            <p className="text-[10px] text-text-secondary leading-relaxed">
                                                Your selfie will be combined in generated pictures of you and your companion.
                                            </p>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        <button
                                            type="button"
                                            onClick={() => userSelfieInputRef.current?.click()}
                                            className="w-full py-4 px-6 rounded-2xl bg-surface border border-border/40 text-text-secondary font-bold text-small hover:border-accent-primary/60 transition-all flex items-center justify-center gap-2 group"
                                        >
                                            <UploadCloud size={16} className="text-text-muted group-hover:text-accent-primary transition-colors" />
                                            Upload Selfie Reference
                                        </button>
                                        <input
                                            type="file"
                                            ref={userSelfieInputRef}
                                            onChange={handleSelfieUpload}
                                            accept={REFERENCE_IMAGE_ACCEPT}
                                            className="hidden"
                                        />
                                        <p className="text-[10px] text-text-muted/60 leading-relaxed px-1">
                                            Optional. We use this photo so you look like yourself in shared pictures of the two of you.
                                        </p>
                                        <ReferenceImageRequirements compact />
                                    </div>
                                )}

                                {selfieError && (
                                    <p className="text-[10px] font-black text-danger uppercase tracking-widest">{selfieError}</p>
                                )}
                            </div>
                        </div>
                    </div>
                );

            // ── Step 5: The Inner Life ──────────────────────────────────────────
            case 5: {
                const experienceOpts = ['Inexperienced', 'Somewhat experienced', 'Experienced', 'Very experienced', 'Adventurous & open'];
                const spiritualityOpts = ['Not religious', 'Spiritual, not religious', 'Casually religious', 'Devout', 'Agnostic', 'Atheist'];
                const politicsOpts = ['Far left', 'Left', 'Centre-left', 'Moderate', 'Centre-right', 'Right', 'Non-political'];
                const lifestyleOpts = ['Fitness-focused', 'Plant-based diet', 'Social drinker', 'Non-drinker', 'Night owl', 'Early riser', 'Homebody', 'Adventurer'];

                return (
                    <div className="space-y-10 animate-in max-w-2xl mx-auto">
                        <div className="text-center space-y-3">
                            <h2 className="text-display font-display">The Inner Life.</h2>
                            <p className="text-text-secondary text-body">
                                Deeper dimensions that shape who <span className="text-accent-primary font-bold">{data.partnerName || 'your partner'}</span> really is.
                            </p>
                            <p className="text-[11px] text-text-muted italic">All fields are optional — the AI expands any gaps based on their personality.</p>
                        </div>

                        <div className="space-y-8 glass-card p-8 rounded-[3rem]">
                            <div className="space-y-3">
                                <label className="text-micro font-black text-accent-primary px-1 uppercase tracking-widest block">Career <span className="text-text-muted normal-case font-normal tracking-normal">What do they do?</span></label>
                                <input type="text" value={data.career || ''} onChange={(e) => updateData({ career: e.target.value })}
                                    placeholder="e.g. Graphic designer at a small studio" className="field-input w-full p-5 rounded-2xl placeholder:opacity-20 text-small" />
                            </div>

                            <div className="space-y-3">
                                <label className="text-micro font-black text-accent-primary px-1 uppercase tracking-widest block">Education <span className="text-text-muted normal-case font-normal tracking-normal">Background</span></label>
                                <input type="text" value={data.education || ''} onChange={(e) => updateData({ education: e.target.value })}
                                    placeholder="e.g. BA in Fine Arts, University of Texas" className="field-input w-full p-5 rounded-2xl placeholder:opacity-20 text-small" />
                            </div>

                            <div className="space-y-3">
                                <label className="text-micro font-black text-accent-primary px-1 uppercase tracking-widest block">Hobbies <span className="text-text-muted normal-case font-normal tracking-normal">What fills their free time?</span></label>
                                <input type="text" value={data.hobbies || ''} onChange={(e) => updateData({ hobbies: e.target.value })}
                                    placeholder="e.g. Reading, hiking, cooking, old movies" className="field-input w-full p-5 rounded-2xl placeholder:opacity-20 text-small" />
                            </div>

                            <div className="space-y-3">
                                <label className="text-micro font-black text-accent-primary px-1 uppercase tracking-widest block">Spirituality</label>
                                <div className="flex flex-wrap gap-3">
                                    {spiritualityOpts.map((opt) => (
                                        <button key={opt} onClick={() => updateData({ spirituality: opt })}
                                            className={cn("px-6 py-3 rounded-2xl border transition-all text-small font-semibold",
                                                data.spirituality === opt ? "border-accent-primary bg-accent-primary text-white shadow-lg shadow-accent-primary/20" : "border-border/40 bg-bg-secondary hover:border-accent-primary/40")}>
                                            {opt}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-3">
                                <label className="text-micro font-black text-accent-primary px-1 uppercase tracking-widest block">Political Lean</label>
                                <div className="flex flex-wrap gap-3">
                                    {politicsOpts.map((opt) => (
                                        <button key={opt} onClick={() => updateData({ politics: opt })}
                                            className={cn("px-6 py-3 rounded-2xl border transition-all text-small font-semibold",
                                                data.politics === opt ? "border-accent-primary bg-accent-primary text-white" : "border-border/40 bg-bg-secondary hover:border-accent-primary/40")}>
                                            {opt}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-3">
                                <label className="text-micro font-black text-accent-primary px-1 uppercase tracking-widest block">Lifestyle <span className="text-text-muted normal-case font-normal tracking-normal">(pick any)</span></label>
                                <div className="flex flex-wrap gap-3">
                                    {lifestyleOpts.map((opt) => {
                                        const selected = (data.lifestyle || '').includes(opt);
                                        return (
                                            <button key={opt} onClick={() => {
                                                const current = data.lifestyle ? data.lifestyle.split(', ') : [];
                                                const updated = selected ? current.filter(x => x !== opt) : [...current, opt];
                                                updateData({ lifestyle: updated.join(', ') });
                                            }}
                                                className={cn("px-6 py-3 rounded-2xl border transition-all text-small font-semibold",
                                                    selected ? "border-accent-primary bg-accent-primary text-white" : "border-border/40 bg-bg-secondary hover:border-accent-primary/40")}>
                                                {opt}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="space-y-3">
                                <label className="text-micro font-black text-accent-primary px-1 uppercase tracking-widest block">Family Relationship <span className="text-text-muted normal-case font-normal tracking-normal">How do they relate to family now?</span></label>
                                <input type="text" value={data.familyDynamic || ''} onChange={(e) => updateData({ familyDynamic: e.target.value })}
                                    placeholder="e.g. Close with mom, complicated with dad, protective of younger sibling" className="field-input w-full p-5 rounded-2xl placeholder:opacity-20 text-small" />
                            </div>

                            <div className="space-y-3">
                                <label className="text-micro font-black text-accent-primary px-1 uppercase tracking-widest block">Sexual Experience <span className="text-text-muted normal-case font-normal tracking-normal">Shapes how they engage intimately</span></label>
                                <div className="flex flex-wrap gap-3">
                                    {experienceOpts.map((opt) => (
                                        <button key={opt} onClick={() => updateData({ sexualExperience: opt })}
                                            className={cn("px-6 py-3 rounded-2xl border transition-all text-small font-semibold",
                                                data.sexualExperience === opt ? "border-accent-primary bg-accent-primary text-white" : "border-border/40 bg-bg-secondary hover:border-accent-primary/40")}>
                                            {opt}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-3">
                                <label className="text-micro font-black text-accent-primary px-1 uppercase tracking-widest block">A Private Wound <span className="text-text-muted normal-case font-normal tracking-normal">Something they carry but rarely share</span></label>
                                <textarea value={data.secretWound || ''} onChange={(e) => updateData({ secretWound: e.target.value })}
                                    placeholder="e.g. Lost a best friend to cancer at 22. Still carries guilt about a relationship they ended badly."
                                    className="field-input w-full p-5 h-28 rounded-2xl resize-none placeholder:opacity-20 text-small leading-relaxed" />
                            </div>
                        </div>
                    </div>
                );
            }

            default:
                return null;
        }
    };

    // ─── Layout ────────────────────────────────────────────────────────────────
    return (
        <AgeGate>
            <main className="min-h-screen bg-bg-primary flex flex-col pt-8 relative overflow-hidden">
                <div className="glow-orb top-[-20%] left-[-10%] scale-150 opacity-40" />
                <div className="glow-orb bottom-[-20%] right-[-10%] scale-150 rotate-180 opacity-30" />

                {/* Progress */}
                <div className="max-w-2xl mx-auto w-full px-6 sm:px-8 mb-8 relative z-10">
                    <div className="flex justify-between items-end mb-3">
                        <div className="space-y-0.5">
                            <p className="text-[10px] text-accent-primary font-black uppercase tracking-widest leading-none">Step {step} of {STEPS.length}</p>
                            <h4 className="text-xl sm:text-title text-text-primary leading-tight">{STEPS[step - 1]}</h4>
                        </div>
                        <div className="flex gap-1.5">
                            {STEPS.map((_, i) => (
                                <div key={i} className={cn(
                                    "h-1.5 rounded-full transition-all duration-500",
                                    i < step ? "bg-accent-primary w-8" : "bg-surface w-4"
                                )} />
                            ))}
                        </div>
                    </div>
                    <div className="h-1 w-full bg-surface rounded-full overflow-hidden">
                        <motion.div
                            initial={false}
                            animate={{ width: `${(step / STEPS.length) * 100}%` }}
                            transition={{ type: 'spring', stiffness: 100, damping: 20 }}
                            className="h-full bg-gradient-to-r from-accent-primary to-accent-warm shadow-[0_0_12px_rgba(196,98,106,0.4)]"
                        />
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-8 relative z-10 overflow-y-auto pb-6">
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={step}
                            initial={{ opacity: 0, scale: 0.98, y: 12 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 1.02, y: -10 }}
                            transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
                        >
                            {renderStep()}
                        </motion.div>
                    </AnimatePresence>
                </div>

                {/* Footer Nav */}
                <footer className="py-10 px-6 sm:px-8 max-w-4xl mx-auto w-full relative z-20">
                    <div className="flex flex-col sm:flex-row justify-between items-center gap-4 sm:gap-6">
                        <button onClick={prevStep} disabled={step === 1}
                            className={cn(
                                "w-full sm:w-auto order-2 sm:order-1 flex items-center justify-center gap-2 px-10 py-4.5 rounded-full text-small font-bold transition-all border border-border/20",
                                step === 1 ? "opacity-0 pointer-events-none" : "bg-bg-secondary hover:bg-surface"
                            )}>
                            <ChevronLeft size={20} className="text-accent-primary" />
                            Back
                        </button>

                        {step < STEPS.length ? (
                            <button onClick={nextStep} disabled={!isStepValid()}
                                className={cn(
                                    "w-full sm:w-auto order-1 sm:order-2 flex items-center justify-center gap-2 px-14 py-5 rounded-full text-small font-black transition-all group",
                                    isStepValid()
                                        ? "bg-accent-primary text-white shadow-[0_15px_35px_rgba(196,98,106,0.3)] hover:scale-105 active:scale-95"
                                        : "bg-surface text-text-muted cursor-not-allowed border border-border/10"
                                )}>
                                <span className="uppercase tracking-[0.1em]">Continue</span>
                                <ChevronRight size={20} className="transition-transform group-hover:translate-x-1" />
                            </button>
                        ) : (
                            <div className="w-full sm:w-auto order-1 sm:order-2 flex flex-col items-center gap-3">
                                <button
                                    disabled={!isStepValid() || isManifesting}
                                    onClick={async () => {
                                        setIsManifesting(true);
                                        if (!(data.partnerAge >= MIN_COMPANION_AGE)) {
                                            alert(`Your companion must be ${MIN_COMPANION_AGE} or older. Please go back and choose an age.`);
                                            setIsManifesting(false);
                                            return;
                                        }
                                        try {
                                            const chosenGender = data.partnerGender || 'f';
                                            const defaultAvatarForGender = chosenGender === 'm' ? 'm_30s_1' : chosenGender === 'nb' ? 'nb_30s_1' : 'f_30s_1';
                                            const rawAvatarId = data.partnerPortrait?.id;
                                            const validAvatarId = (rawAvatarId && !isHiddenOnboardingAvatarId(rawAvatarId) && (
                                                (chosenGender === 'm' && (rawAvatarId.startsWith('m') || rawAvatarId === 'custom')) ||
                                                (chosenGender === 'nb' && (rawAvatarId.startsWith('nb') || rawAvatarId === 'custom')) ||
                                                (chosenGender === 'f' && (rawAvatarId.startsWith('f') || rawAvatarId === 'custom'))
                                            )) ? rawAvatarId : defaultAvatarForGender;

                                            const res = await manifestPartner({
                                                name: data.partnerName,
                                                age: data.partnerAge,
                                                avatarId: validAvatarId,
                                                avatarGender: chosenGender,
                                                temperament: data.temperament,
                                                humor: data.humor,
                                                communication: data.communication,
                                                loveLanguage: data.loveLanguage,
                                                culture: data.culture,
                                                style: data.style,
                                                customTraits: data.customTraits,
                                                familySetup: data.familySetup,
                                                innerWorld: data.innerWorld,
                                                fears: data.fears,
                                                aspirations: data.aspirations,
                                                lifeStory: data.partnerPortrait?.lifeStory,
                                                familyHistory: data.partnerPortrait?.familyHistory,
                                                career: data.career || data.partnerPortrait?.career,
                                                goal: data.partnerPortrait?.goal,
                                                hobbies: data.hobbies,
                                                spirituality: data.spirituality,
                                                politics: data.politics,
                                                lifestyle: data.lifestyle,
                                                familyDynamic: data.familyDynamic,
                                                sexualExperience: data.sexualExperience,
                                                secretWound: data.secretWound,
                                                education: data.education,
                                                relationshipStatus: data.partnerPortrait?.relationshipStatus || 'single',
                                                userName: data.userName,
                                                userBio: data.userBio,
                                                userGender: data.userGender,
                                                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                                                createOnly: newCompanion,
                                            });
                                            if (res.success) {
                                                if (newCompanion) {
                                                    const { reloadIntoChat } = await import('@/lib/companion-switch-client');
                                                    reloadIntoChat();
                                                } else {
                                                    window.location.href = '/app/chat';
                                                }
                                            }
                                            else { 
                                                alert('Setup failed: ' + res.error); 
                                                setIsManifesting(false);
                                            }
                                        } catch (e: any) {
                                            alert('Setup critical error: ' + e.message);
                                            setIsManifesting(false);
                                        }
                                    }}
                                    className={cn(
                                        "w-full sm:w-auto flex items-center justify-center gap-3 px-16 py-5 rounded-full font-black uppercase tracking-[0.1em] transition-all",
                                        (isStepValid() && !isManifesting)
                                            ? "bg-gradient-to-tr from-accent-primary to-accent-secondary text-white shadow-[0_20px_50px_rgba(196,98,106,0.4)] hover:scale-105 active:scale-95"
                                            : "bg-surface text-text-muted cursor-not-allowed border border-border/10"
                                    )}>
                                    {isManifesting ? 'Initializing...' : 'Create Profile'}
                                    <Check size={20} className={cn(isManifesting && "animate-pulse")} />
                                </button>
                                {!isStepValid() && step === 4 && (
                                    <p className="text-[10px] font-black text-danger uppercase tracking-widest animate-pulse">
                                        {!data.userName.trim() ? "Name Required to Finish" : !data.userGender ? "Please Select Your Gender to Finish" : "Complete Required Fields"}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                </footer>
            </main>
        </AgeGate>
    );
}
