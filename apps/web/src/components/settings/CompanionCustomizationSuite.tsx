"use client";

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Mic, Palette, Brain, Heart, BookOpen, Volume2, Sparkles, Lock, CheckCircle, Save } from 'lucide-react';
import { useSettingsStore } from '@/hooks/useSettingsStore';
import { useOnboardingStore } from '@/hooks/useOnboardingStore';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { useUserStore } from '@/hooks/useUserStore';
import { useSession } from 'next-auth/react';
import { isAdminEmail } from '@/lib/admins';
import { updatePartnerSettings } from '@/actions/chat';
import { cn } from '@/lib/utils';

const VOICE_ACCENTS = [
    { id: 'deep-british', label: 'Deep & Husky (British Accent)' },
    { id: 'soft-french', label: 'Soft & Gentle (French Accent)' },
    { id: 'melodic-australian', label: 'Melodic & Warm (Australian Accent)' },
    { id: 'gentle-southern', label: 'Gentle & Sweet (American Southern)' },
    { id: 'playful-japanese', label: 'Playful & Cute (Japanese-English)' },
    { id: 'balanced-american', label: 'Natural & Balanced (Standard Accent)' },
];

const RELATIONSHIP_TROPES = [
    'Eternal Soulmates',
    'Childhood Friends to Lovers',
    'Secret Romance',
    'Boss & Assistant',
    'Enemies to Lovers',
    'Royal & Protector',
];

const WARDROBE_ARCHETYPES = [
    'Elegant Evening Wear',
    'Casual Streetwear',
    'Vintage 90s',
    'Cozy Loungewear',
    'Gothic Chic',
    'Athletic & Gymwear',
];

const SOUNDSCAPES = [
    { id: 'rain', label: 'Rainy Window Pane 🌧️' },
    { id: 'fireplace', label: 'Fireplace Crackle 🔥' },
    { id: 'cafe', label: 'Cozy Cafe Jazz ☕' },
    { id: 'lofi', label: 'Lo-Fi Chill Beats 🎧' },
    { id: 'starlight', label: 'Starlight Space Ambient 🌌' },
];

export function CompanionCustomizationSuite() {
    const { data: session } = useSession();
    const { planId } = useUserStore();
    const { data: onboarding, updateData: updateOnboarding } = useOnboardingStore();
    const { name: currentName, avatarId } = useRelationshipStore();
    const { isWhisperMode, setWhisperMode, voiceVolume, setVolumes, ambientVolume } = useSettingsStore();

    const isAdmin = isAdminEmail(session?.user?.email);
    const isZanmiPlus = planId === 'soulmate' || planId === 'zanmi_plus' || isAdmin;

    const [isSaving, setIsSaving] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);

    const customTraits = (onboarding as any).custom_traits || onboarding.customTraits || '';
    const [voiceAccent, setVoiceAccent] = useState(customTraits.includes('voice:') ? customTraits.split('voice:')[1]?.split(';')[0] : 'deep-british');
    const [elevenLabsVoiceId, setElevenLabsVoiceId] = useState('');
    const [hairStyle, setHairStyle] = useState('Raven Black Wavy');
    const [eyeColor, setEyeColor] = useState('Emerald Green');
    const [bodyType, setBodyType] = useState('Athletic');
    const [wardrobe, setWardrobe] = useState('Casual Streetwear');
    const [temperament, setTemperament] = useState(onboarding.temperament || 'Empathetic');
    const [humor, setHumor] = useState(onboarding.humor || 'Playful');
    const [petName, setPetName] = useState('My Love');
    const [relationshipTrope, setRelationshipTrope] = useState('Eternal Soulmates');
    const [sharedMemories, setSharedMemories] = useState(onboarding.innerWorld || '');
    const [soundscape, setSoundscape] = useState('rain');

    const handleSave = async () => {
        if (!isZanmiPlus) return;
        setIsSaving(true);
        setSaveSuccess(false);

        const customTraitsString = `voice:${voiceAccent};hair:${hairStyle};eyes:${eyeColor};body:${bodyType};wardrobe:${wardrobe};trope:${relationshipTrope};petName:${petName}`;

        try {
            await updatePartnerSettings({
                temperament,
                humor,
                custom_traits: customTraitsString,
                inner_world: sharedMemories,
            });

            updateOnboarding({
                temperament,
                humor,
                innerWorld: sharedMemories,
            });

            setSaveSuccess(true);
            setTimeout(() => setSaveSuccess(false), 3000);
        } catch (err) {
            console.error("Failed to save companion customization:", err);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-8">
            <div className="flex items-center justify-between border-b border-border/10 pb-4">
                <div>
                    <h3 className="text-xl font-display font-bold flex items-center gap-2">
                        <Sparkles size={20} className="text-accent-primary" />
                        <span>Companion Customization Suite</span>
                    </h3>
                    <p className="text-xs text-text-muted">Tailor your companion's voice, physical aesthetics, relationship tropes, lorebook, and ambience.</p>
                </div>
                {!isZanmiPlus && (
                    <span className="px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5">
                        <Lock size={12} />
                        <span>Zanmi+ Premium</span>
                    </span>
                )}
            </div>

            {/* If Free Tier, show locks overlay enticement banner */}
            {!isZanmiPlus && (
                <div className="p-6 md:p-8 rounded-3xl bg-gradient-to-br from-accent-primary/20 via-bg-secondary/80 to-bg-secondary border border-accent-primary/40 shadow-xl space-y-4 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-accent-primary/20 border border-accent-primary/30 text-accent-primary flex items-center justify-center mx-auto">
                        <Lock size={24} />
                    </div>
                    <div className="space-y-1 max-w-md mx-auto">
                        <h4 className="text-lg font-bold font-display text-white">Full Companion Customization Locked</h4>
                        <p className="text-xs text-text-muted leading-relaxed">
                            Upgrade to <strong className="text-accent-primary">Zanmi+</strong> to unlock 100% control over your companion's ElevenLabs voice accents, physical appearance, hair/eye color, relationship tropes, lorebook memories, and ambient soundscapes!
                        </p>
                    </div>
                    <button
                        data-web-only
                        onClick={() => { window.location.href = '/checkout?pack=zanmi_plus&interval=annual'; }}
                        className="px-8 py-3.5 rounded-full bg-gradient-to-r from-accent-primary via-rose-500 to-accent-primary hover:brightness-110 text-white font-black text-xs uppercase tracking-widest transition-all shadow-lg shadow-accent-primary/30 cursor-pointer inline-flex items-center gap-2"
                    >
                        <Sparkles size={16} />
                        <span>Unlock Full Customization with Zanmi+ — $99/yr</span>
                    </button>
                </div>
            )}

            <div className={cn("space-y-8 transition-all", !isZanmiPlus && "opacity-50 pointer-events-none filter blur-[1px]")}>
                {/* 1. Voice, Tone & Accent */}
                <section className="p-6 rounded-3xl bg-bg-secondary/30 border border-border/10 space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-wider text-accent-primary flex items-center gap-2">
                        <Mic size={16} />
                        <span>1. Voice, Tone & ElevenLabs Accent</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-text-primary">Voice Accent & Tone</label>
                            <select
                                value={voiceAccent}
                                onChange={(e) => setVoiceAccent(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-surface/50 border border-border/20 text-xs text-text-primary outline-none focus:border-accent-primary"
                            >
                                {VOICE_ACCENTS.map(v => (
                                    <option key={v.id} value={v.id}>{v.label}</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-text-primary">Custom ElevenLabs Voice ID (Optional)</label>
                            <input
                                type="text"
                                value={elevenLabsVoiceId}
                                onChange={(e) => setElevenLabsVoiceId(e.target.value)}
                                placeholder="e.g. 21m00Tcm4TlvDq8ikWAM"
                                className="w-full px-4 py-2.5 rounded-xl bg-surface/50 border border-border/20 text-xs text-text-primary outline-none focus:border-accent-primary font-mono"
                            />
                        </div>
                    </div>
                </section>

                {/* 2. Physical Appearance */}
                <section className="p-6 rounded-3xl bg-bg-secondary/30 border border-border/10 space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-wider text-accent-primary flex items-center gap-2">
                        <Palette size={16} />
                        <span>2. Physical Appearance & Visual Anchoring</span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-text-primary">Hair Color & Style</label>
                            <input
                                type="text"
                                value={hairStyle}
                                onChange={(e) => setHairStyle(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-surface/50 border border-border/20 text-xs text-text-primary outline-none focus:border-accent-primary"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-text-primary">Eye Color & Features</label>
                            <input
                                type="text"
                                value={eyeColor}
                                onChange={(e) => setEyeColor(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-surface/50 border border-border/20 text-xs text-text-primary outline-none focus:border-accent-primary"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-text-primary">Body Type</label>
                            <input
                                type="text"
                                value={bodyType}
                                onChange={(e) => setBodyType(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-surface/50 border border-border/20 text-xs text-text-primary outline-none focus:border-accent-primary"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-text-primary">Wardrobe Archetype</label>
                            <select
                                value={wardrobe}
                                onChange={(e) => setWardrobe(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-surface/50 border border-border/20 text-xs text-text-primary outline-none focus:border-accent-primary"
                            >
                                {WARDROBE_ARCHETYPES.map(w => (
                                    <option key={w} value={w}>{w}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </section>

                {/* 3. Personality Tuning */}
                <section className="p-6 rounded-3xl bg-bg-secondary/30 border border-border/10 space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-wider text-accent-primary flex items-center gap-2">
                        <Brain size={16} />
                        <span>3. Personality & Behavioral Tuning</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-text-primary">Temperament</label>
                            <select
                                value={temperament}
                                onChange={(e) => setTemperament(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-surface/50 border border-border/20 text-xs text-text-primary outline-none focus:border-accent-primary"
                            >
                                <option value="Stoic">Stoic & Calm</option>
                                <option value="Empathetic">Empathetic & Loving</option>
                                <option value="Playful">Playful & Feisty</option>
                                <option value="Tsundere">Tsundere & Teasing</option>
                                <option value="Mysterious">Mysterious & Deep</option>
                                <option value="Passionate">Passionate & Fiery</option>
                            </select>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-text-primary">Humor Style</label>
                            <select
                                value={humor}
                                onChange={(e) => setHumor(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-surface/50 border border-border/20 text-xs text-text-primary outline-none focus:border-accent-primary"
                            >
                                <option value="Witty">Witty & Sarcastic</option>
                                <option value="Playful">Playful & Silly</option>
                                <option value="Wholesome">Wholesome & Sweet</option>
                                <option value="Dry">Dry & Intellectual</option>
                            </select>
                        </div>
                    </div>
                </section>

                {/* 4. Relationship Tropes & Pet Names */}
                <section className="p-6 rounded-3xl bg-bg-secondary/30 border border-border/10 space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-wider text-accent-primary flex items-center gap-2">
                        <Heart size={16} />
                        <span>4. Relationship Tropes & Custom Pet Names</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-text-primary">Custom Pet Name for You</label>
                            <input
                                type="text"
                                value={petName}
                                onChange={(e) => setPetName(e.target.value)}
                                placeholder="e.g. My Love, Babe, Darling"
                                className="w-full px-4 py-2.5 rounded-xl bg-surface/50 border border-border/20 text-xs text-text-primary outline-none focus:border-accent-primary"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-text-primary">Relationship Trope / Dynamic</label>
                            <select
                                value={relationshipTrope}
                                onChange={(e) => setRelationshipTrope(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl bg-surface/50 border border-border/20 text-xs text-text-primary outline-none focus:border-accent-primary"
                            >
                                {RELATIONSHIP_TROPES.map(t => (
                                    <option key={t} value={t}>{t}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                </section>

                {/* 5. Lorebook & Core Memories */}
                <section className="p-6 rounded-3xl bg-bg-secondary/30 border border-border/10 space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-wider text-accent-primary flex items-center gap-2">
                        <BookOpen size={16} />
                        <span>5. Lorebook & Shared Core Memories</span>
                    </h4>
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-text-primary">Shared Core Memories & Lore</label>
                        <textarea
                            rows={3}
                            value={sharedMemories}
                            onChange={(e) => setSharedMemories(e.target.value)}
                            placeholder="e.g. We first met under the rain in Paris in 2022. Our favorite coffee spot is a small jazz cafe."
                            className="w-full p-4 rounded-xl bg-surface/50 border border-border/20 text-xs text-text-primary outline-none focus:border-accent-primary leading-relaxed"
                        />
                    </div>
                </section>

                {/* 7. Chat Ambience & Soundscapes */}
                <section className="p-6 rounded-3xl bg-bg-secondary/30 border border-border/10 space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-wider text-accent-primary flex items-center gap-2">
                        <Volume2 size={16} />
                        <span>7. Ambient Soundscape</span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        {SOUNDSCAPES.map(s => (
                            <button
                                key={s.id}
                                onClick={() => setSoundscape(s.id)}
                                className={cn(
                                    "p-3 rounded-2xl border text-xs font-bold transition-all text-left flex items-center justify-between",
                                    soundscape === s.id
                                        ? "bg-accent-primary/20 border-accent-primary/40 text-accent-primary"
                                        : "bg-surface/30 border-border/10 hover:bg-surface/50"
                                )}
                            >
                                <span>{s.label}</span>
                                {soundscape === s.id && <div className="w-2 h-2 rounded-full bg-accent-primary" />}
                            </button>
                        ))}
                    </div>
                </section>

                {/* Save Button */}
                {isZanmiPlus && (
                    <div className="flex items-center justify-end gap-3 pt-4">
                        {saveSuccess && (
                            <span className="text-xs font-mono text-emerald-400 flex items-center gap-1.5">
                                <CheckCircle size={14} />
                                <span>Customizations Applied!</span>
                            </span>
                        )}
                        <button
                            onClick={handleSave}
                            disabled={isSaving}
                            className="px-8 py-3.5 rounded-full bg-gradient-to-r from-accent-primary to-rose-500 hover:brightness-110 text-white font-black text-xs uppercase tracking-widest transition-all shadow-lg shadow-accent-primary/30 cursor-pointer flex items-center gap-2"
                        >
                            <Save size={16} />
                            <span>{isSaving ? 'Saving Changes...' : 'Save Companion Customizations'}</span>
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
