"use client";

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, Sparkles, Save, ChevronDown, ChevronUp, RefreshCw, CheckCircle, AlertCircle } from 'lucide-react';
import { useOnboardingStore } from '@/hooks/useOnboardingStore';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { generateAndLockBackstory } from '@/actions/chat';
import { cn } from '@/lib/utils';

const CHIP = (opts: string[], value: string | undefined, onChange: (v: string) => void) => (
    <div className="flex flex-wrap gap-2">
        {opts.map((opt) => (
            <button
                key={opt}
                onClick={() => onChange(opt)}
                className={cn(
                    "px-5 py-2.5 rounded-xl border transition-all text-small font-semibold",
                    value === opt
                        ? "border-accent-primary bg-accent-primary text-white shadow-md shadow-accent-primary/20"
                        : "border-border/40 bg-bg-secondary hover:border-accent-primary/40 text-text-secondary"
                )}
            >
                {opt}
            </button>
        ))}
    </div>
);

const MULTI_CHIP = (opts: string[], value: string | undefined, onChange: (v: string) => void) => {
    const selected = value ? value.split(', ') : [];
    return (
        <div className="flex flex-wrap gap-2">
            {opts.map((opt) => {
                const isOn = selected.includes(opt);
                return (
                    <button
                        key={opt}
                        onClick={() => {
                            const updated = isOn ? selected.filter(x => x !== opt) : [...selected, opt];
                            onChange(updated.join(', '));
                        }}
                        className={cn(
                            "px-5 py-2.5 rounded-xl border transition-all text-small font-semibold",
                            isOn
                                ? "border-accent-primary bg-accent-primary text-white"
                                : "border-border/40 bg-bg-secondary hover:border-accent-primary/40 text-text-secondary"
                        )}
                    >
                        {opt}
                    </button>
                );
            })}
        </div>
    );
};

export const BackstoryEditor: React.FC = () => {
    const { data, updateData } = useOnboardingStore();
    const { lifeStory, familyHistory, updateBackground } = useRelationshipStore();
    const [isExpanded, setIsExpanded] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
    const [preview, setPreview] = useState<{ life_story: string; family_history: string } | null>(null);

    const hasBackstory = !!(lifeStory && lifeStory.trim().length > 40);

    const handleGenerate = async () => {
        setIsGenerating(true);
        setStatus('idle');
        setPreview(null);

        const partnerName = useRelationshipStore.getState().name || data.partnerName;

        const result = await generateAndLockBackstory({
            name: partnerName,
            age: data.partnerAge || 24,
            temperament: data.temperament || 'Warm',
            humor: data.humor || 'Playful',
            communication: data.communication || 'Direct',
            culture: data.culture || 'Urban/Modern',
            style: data.style || 'Casual',
            family_setup: [
                data.familySetup,
                data.familyDynamic ? `Family dynamic: ${data.familyDynamic}` : '',
            ].filter(Boolean).join(' | '),
            inner_world: [
                data.innerWorld,
                data.career        ? `Career: ${data.career}` : '',
                data.education     ? `Education: ${data.education}` : '',
                data.hobbies       ? `Hobbies: ${data.hobbies}` : '',
                data.spirituality  ? `Spirituality: ${data.spirituality}` : '',
                data.politics      ? `Politics: ${data.politics}` : '',
                data.lifestyle     ? `Lifestyle: ${data.lifestyle}` : '',
                data.sexualExperience ? `Sexual experience: ${data.sexualExperience}` : '',
                data.secretWound   ? `Private wound: ${data.secretWound}` : '',
            ].filter(Boolean).join(' | '),
            love_language: data.loveLanguage,
        });

        setIsGenerating(false);

        if (result.success && result.life_story) {
            setStatus('success');
            setPreview({ life_story: result.life_story, family_history: result.family_history! });
            // Hydrate into relationship store immediately
            updateBackground({ lifeStory: result.life_story, familyHistory: result.family_history! });
            setTimeout(() => setStatus('idle'), 4000);
        } else {
            setStatus('error');
        }
    };

    return (
        <section className="space-y-6 p-8 rounded-[2.5rem] bg-bg-secondary/30 border border-border/10 shadow-2xl relative overflow-hidden">
            {/* Decorative */}
            <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
                <BookOpen size={120} />
            </div>

            {/* Header */}
            <div className="flex items-start justify-between gap-4 relative z-10">
                <div className="space-y-2">
                    <h3 className="text-heading flex items-center gap-3">
                        <BookOpen size={22} className="text-accent-primary" />
                        {data.partnerGender === 'm' ? 'His' : data.partnerGender === 'nb' ? 'Their' : 'Her'} Inner Life
                    </h3>
                    <p className="text-small text-text-secondary italic">
                        {hasBackstory
                            ? "Backstory is set and active. Expand to refine any details."
                            : "No backstory yet. Fill in any details to generate a rich, permanent life history."}
                    </p>
                    {hasBackstory && (
                        <div className="flex items-center gap-2 pt-1">
                            <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                            <span className="text-micro text-green-400 font-bold uppercase tracking-widest">Backstory Active</span>
                        </div>
                    )}
                </div>
                <button
                    onClick={() => setIsExpanded(!isExpanded)}
                    className="flex items-center gap-2 px-5 py-3 rounded-2xl border border-border/30 bg-surface/40 hover:border-accent-primary/40 transition-all text-small font-bold flex-shrink-0"
                >
                    {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    {isExpanded ? 'Collapse' : 'Edit'}
                </button>
            </div>

            {/* Expandable Form */}
            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
                        className="overflow-hidden"
                    >
                        <div className="space-y-8 pt-4 border-t border-border/20">
                            {/* Career */}
                            <div className="space-y-2">
                                <label className="text-micro font-black text-accent-primary uppercase tracking-widest block">
                                    Career <span className="text-text-muted normal-case font-normal tracking-normal">What does she do?</span>
                                </label>
                                <input type="text" value={data.career || ''} onChange={(e) => updateData({ career: e.target.value })}
                                    placeholder="e.g. Graphic designer at a small studio"
                                    className="w-full bg-bg-secondary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small transition-all placeholder:text-text-muted" />
                            </div>

                            {/* Education */}
                            <div className="space-y-2">
                                <label className="text-micro font-black text-accent-primary uppercase tracking-widest block">
                                    Education <span className="text-text-muted normal-case font-normal tracking-normal">Background</span>
                                </label>
                                <input type="text" value={data.education || ''} onChange={(e) => updateData({ education: e.target.value })}
                                    placeholder="e.g. BA in Fine Arts, University of Texas"
                                    className="w-full bg-bg-secondary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small transition-all placeholder:text-text-muted" />
                            </div>

                            {/* Hobbies */}
                            <div className="space-y-2">
                                <label className="text-micro font-black text-accent-primary uppercase tracking-widest block">
                                    Hobbies <span className="text-text-muted normal-case font-normal tracking-normal">Free time</span>
                                </label>
                                <input type="text" value={data.hobbies || ''} onChange={(e) => updateData({ hobbies: e.target.value })}
                                    placeholder="e.g. Reading, hiking, cooking, old movies"
                                    className="w-full bg-bg-secondary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small transition-all placeholder:text-text-muted" />
                            </div>

                            {/* Spirituality */}
                            <div className="space-y-3">
                                <label className="text-micro font-black text-accent-primary uppercase tracking-widest block">Spirituality</label>
                                {CHIP(['Not religious', 'Spiritual, not religious', 'Casually religious', 'Devout', 'Agnostic', 'Atheist'],
                                    data.spirituality, (v) => updateData({ spirituality: v }))}
                            </div>

                            {/* Politics */}
                            <div className="space-y-3">
                                <label className="text-micro font-black text-accent-primary uppercase tracking-widest block">Political Lean</label>
                                {CHIP(['Far left', 'Left', 'Centre-left', 'Moderate', 'Centre-right', 'Right', 'Non-political'],
                                    data.politics, (v) => updateData({ politics: v }))}
                            </div>

                            {/* Lifestyle */}
                            <div className="space-y-3">
                                <label className="text-micro font-black text-accent-primary uppercase tracking-widest block">
                                    Lifestyle <span className="text-text-muted normal-case font-normal tracking-normal">(multi-select)</span>
                                </label>
                                {MULTI_CHIP(['Fitness-focused', 'Plant-based diet', 'Social drinker', 'Non-drinker', 'Night owl', 'Early riser', 'Homebody', 'Adventurer'],
                                    data.lifestyle, (v) => updateData({ lifestyle: v }))}
                            </div>

                            {/* Family Relationship */}
                            <div className="space-y-2">
                                <label className="text-micro font-black text-accent-primary uppercase tracking-widest block">
                                    Family Relationship <span className="text-text-muted normal-case font-normal tracking-normal">How does she relate to family now?</span>
                                </label>
                                <input type="text" value={data.familyDynamic || ''} onChange={(e) => updateData({ familyDynamic: e.target.value })}
                                    placeholder="e.g. Close with mom, complicated with dad, protective of younger sibling"
                                    className="w-full bg-bg-secondary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small transition-all placeholder:text-text-muted" />
                            </div>

                            {/* Sexual Experience */}
                            <div className="space-y-3">
                                <label className="text-micro font-black text-accent-primary uppercase tracking-widest block">Sexual Experience</label>
                                {CHIP(['Inexperienced', 'Somewhat experienced', 'Experienced', 'Very experienced', 'Adventurous & open'],
                                    data.sexualExperience, (v) => updateData({ sexualExperience: v }))}
                            </div>

                            {/* Private Wound */}
                            <div className="space-y-2">
                                <label className="text-micro font-black text-accent-primary uppercase tracking-widest block">
                                    A Private Wound <span className="text-text-muted normal-case font-normal tracking-normal">Something she carries but rarely shares</span>
                                </label>
                                <textarea value={data.secretWound || ''} onChange={(e) => updateData({ secretWound: e.target.value })}
                                    placeholder="e.g. Lost a best friend at 22. Still carries guilt about a relationship she ended badly."
                                    className="w-full bg-bg-secondary border border-border/40 p-4 h-24 rounded-2xl focus:border-accent-primary outline-none text-small leading-relaxed transition-all resize-none placeholder:text-text-muted" />
                            </div>

                            {/* Generate Button */}
                            <div className="flex flex-col gap-4 pt-2">
                                <button
                                    onClick={handleGenerate}
                                    disabled={isGenerating}
                                    className={cn(
                                        "flex items-center justify-center gap-3 w-full py-5 rounded-full font-black uppercase tracking-widest text-small transition-all shadow-xl",
                                        isGenerating ? "bg-accent-primary/50 cursor-not-allowed" :
                                        status === 'success' ? "bg-green-500 text-white" :
                                        status === 'error' ? "bg-red-500/80 text-white" :
                                        "bg-gradient-to-r from-accent-primary to-accent-secondary text-white hover:scale-[1.02] active:scale-[0.98]"
                                    )}
                                >
                                    {isGenerating ? (
                                        <>
                                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                            Writing her story...
                                        </>
                                    ) : status === 'success' ? (
                                        <><CheckCircle size={20} /> Backstory saved</>
                                    ) : status === 'error' ? (
                                        <><AlertCircle size={20} /> Generation failed — retry</>
                                    ) : (
                                        <>
                                            <Sparkles size={18} />
                                            {hasBackstory ? 'Regenerate Backstory' : 'Generate Backstory'}
                                        </>
                                    )}
                                </button>
                                <p className="text-[11px] text-text-muted text-center italic">
                                    AI writes a full life story & family history from your inputs. Takes ~10 seconds.
                                    {hasBackstory && " Regenerating will replace the existing backstory."}
                                </p>
                            </div>

                            {/* Preview */}
                            {preview && (
                                <motion.div
                                    initial={{ opacity: 0, y: 12 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="space-y-6 p-6 rounded-3xl bg-accent-primary/5 border border-accent-primary/20"
                                >
                                    <div className="space-y-3">
                                        <p className="text-micro font-black text-accent-primary uppercase tracking-widest">Life Story</p>
                                        <p className="text-small text-text-secondary leading-relaxed whitespace-pre-wrap">{preview.life_story}</p>
                                    </div>
                                    <div className="space-y-3 pt-4 border-t border-border/20">
                                        <p className="text-micro font-black text-accent-primary uppercase tracking-widest">Family History</p>
                                        <p className="text-small text-text-secondary leading-relaxed whitespace-pre-wrap">{preview.family_history}</p>
                                    </div>
                                </motion.div>
                            )}

                            {/* Existing backstory preview (collapsed, no regeneration yet) */}
                            {!preview && hasBackstory && (
                                <details className="group">
                                    <summary className="text-micro font-black text-text-muted uppercase tracking-widest cursor-pointer hover:text-accent-primary transition-colors flex items-center gap-2">
                                        <BookOpen size={12} /> View current backstory
                                    </summary>
                                    <div className="mt-4 p-5 rounded-2xl bg-surface/30 border border-border/20 space-y-4">
                                        <p className="text-small text-text-secondary leading-relaxed whitespace-pre-wrap">{lifeStory}</p>
                                        {familyHistory && (
                                            <div className="pt-4 border-t border-border/20">
                                                <p className="text-micro font-black text-text-muted uppercase tracking-widest mb-2">Family</p>
                                                <p className="text-small text-text-secondary leading-relaxed whitespace-pre-wrap">{familyHistory}</p>
                                            </div>
                                        )}
                                    </div>
                                </details>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </section>
    );
};
