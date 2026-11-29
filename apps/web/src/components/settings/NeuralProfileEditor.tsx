"use client";

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Brain, Save, CheckCircle, AlertCircle, Edit3 } from 'lucide-react';
import { useOnboardingStore } from '@/hooks/useOnboardingStore';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { Portrait } from '@/components/portraits/Portrait';
import { updatePartnerSettings } from '@/actions/chat';
import { cn } from '@/lib/utils';

import { useActivePortrait } from '@/hooks/useActivePortrait';

export const NeuralProfileEditor: React.FC = () => {
    const { data, updateData } = useOnboardingStore();
    const { name: currentName, avatarId } = useRelationshipStore();
    const portrait = useActivePortrait();
    const [isSaving, setIsSaving] = useState(false);
    const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');

    const [localData, setLocalData] = useState({
        partnerName: data.partnerName || currentName,
        temperament: data.temperament,
        humor: data.humor,
        communication: data.communication,
        innerWorld: data.innerWorld,
        fears: data.fears,
        aspirations: data.aspirations
    });

    // Handle hydration from store
    React.useEffect(() => {
        setLocalData({
            partnerName: data.partnerName || currentName,
            temperament: data.temperament,
            humor: data.humor,
            communication: data.communication,
            innerWorld: data.innerWorld,
            fears: data.fears,
            aspirations: data.aspirations
        });
    }, [data, currentName]);

    const handleSave = async () => {
        setIsSaving(true);
        setSaveStatus('idle');

        // Optimistic Update: Apply on the fly to local state
        updateData(localData);
        const { avatarGender, partnerAge, partnerTimezone } = useRelationshipStore.getState();
        useRelationshipStore.getState().setIdentity(
            localData.partnerName, 
            avatarId, 
            avatarGender, 
            partnerAge, 
            partnerTimezone
        );

        try {
            await updatePartnerSettings({
                name: localData.partnerName,
                temperament: localData.temperament,
                humor: localData.humor,
                communication: localData.communication,
                inner_world: localData.innerWorld,
                fears: localData.fears,
                aspirations: localData.aspirations
            });
            
            setSaveStatus('success');
            setTimeout(() => setSaveStatus('idle'), 3000);
        } catch (error) {
            console.error("Failed to update neural profile", error);
            setSaveStatus('error');
            // Optional: revert local state if server fails, but user suggested 'apply update after reload' as an alternative
            // suggesting they are fine with it being local-only for a while.
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <section className="space-y-8 p-8 rounded-[2.5rem] bg-bg-secondary/30 border border-border/10 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 opacity-5">
                <Brain size={120} />
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                <div className="space-y-2">
                    <h3 className="text-display-sm md:text-heading flex items-center gap-3">
                         <Brain size={24} className="text-accent-primary" />
                         Personality & Profile
                    </h3>
                    <p className="text-small text-text-secondary italic">Define the core traits, communication style, and inner thoughts of your companion.</p>
                </div>
                
                {/* Visual Identity Preview */}
                <div className="flex items-center gap-4 p-3 rounded-3xl bg-surface/40 border border-border/20 backdrop-blur-sm pr-6">
                    <div className="w-14 h-14 rounded-2xl overflow-hidden border border-accent-primary/20 bg-bg-secondary shadow-lg">
                        {portrait ? (
                            <Portrait className="w-full h-full scale-125" portrait={portrait} />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center opacity-30">
                                <Brain size={24} />
                            </div>
                        )}
                    </div>
                    <div className="space-y-1">
                        <p className="text-micro font-black uppercase tracking-widest text-text-muted">Identity</p>
                        <p className="text-small font-bold text-accent-primary">{localData.partnerName || 'Initializing...'}</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
                <div className="space-y-6">
                    <div className="space-y-2">
                        <label className="text-micro font-black uppercase tracking-widest text-text-muted">Companion Name</label>
                        <input 
                            type="text" 
                            value={localData.partnerName}
                            onChange={(e) => setLocalData({ ...localData, partnerName: e.target.value })}
                            className="w-full bg-bg-secondary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small font-bold transition-all placeholder:text-text-muted"
                            placeholder="Partner Name"
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-micro font-black uppercase tracking-widest text-text-muted">Temperament</label>
                        <select 
                            value={localData.temperament}
                            onChange={(e) => setLocalData({ ...localData, temperament: e.target.value })}
                            className="w-full bg-bg-secondary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small font-bold transition-all appearance-none"
                        >
                            {['Stoic', 'Playful', 'Vulnerable', 'Seductive', 'Intellectual', 'Ethereal'].map(t => (
                                <option key={t} value={t} className="bg-bg-secondary text-text-primary">{t}</option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-2">
                        <label className="text-micro font-black uppercase tracking-widest text-text-muted">Communication</label>
                        <select 
                            value={localData.communication}
                            onChange={(e) => setLocalData({ ...localData, communication: e.target.value })}
                            className="w-full bg-bg-secondary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small font-bold transition-all appearance-none"
                        >
                            {['Direct', 'Poetic', 'Minimalist', 'Teasing', 'Formal'].map(c => (
                                <option key={c} value={c} className="bg-bg-secondary text-text-primary">{c}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="space-y-2">
                        <label className="text-micro font-black uppercase tracking-widest text-text-muted">Inner World / Bio</label>
                        <textarea 
                            rows={4}
                            value={localData.innerWorld}
                            onChange={(e) => setLocalData({ ...localData, innerWorld: e.target.value })}
                            className="w-full bg-bg-secondary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small font-bold leading-relaxed transition-all resize-none placeholder:text-text-muted"
                            placeholder="Who she is inside..."
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-micro font-black uppercase tracking-widest text-text-muted">Fears</label>
                            <textarea 
                                rows={2}
                                value={localData.fears}
                                onChange={(e) => setLocalData({ ...localData, fears: e.target.value })}
                                className="w-full bg-bg-secondary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small font-bold leading-relaxed transition-all resize-none placeholder:text-text-muted"
                                placeholder="What haunts her..."
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-micro font-black uppercase tracking-widest text-text-muted">Aspirations</label>
                            <textarea 
                                rows={2}
                                value={localData.aspirations}
                                onChange={(e) => setLocalData({ ...localData, aspirations: e.target.value })}
                                className="w-full bg-bg-secondary border border-border/40 p-4 rounded-2xl focus:border-accent-primary outline-none text-small font-bold leading-relaxed transition-all resize-none placeholder:text-text-muted"
                                placeholder="What she dreams of..."
                            />
                        </div>
                    </div>

                    <div className="flex items-end justify-end pt-4">
                        <button
                            onClick={handleSave}
                            disabled={isSaving}
                            className={cn(
                                "flex items-center gap-3 px-10 py-4 rounded-full font-bold transition-all shadow-xl",
                                isSaving ? "bg-accent-primary/50 cursor-not-allowed" : 
                                saveStatus === 'success' ? "bg-success text-white" :
                                saveStatus === 'error' ? "bg-danger text-white" :
                                "bg-accent-primary text-white hover:bg-accent-secondary hover:-translate-y-1"
                            )}
                        >
                            {isSaving ? (
                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : saveStatus === 'success' ? (
                                <CheckCircle size={20} />
                            ) : saveStatus === 'error' ? (
                                <AlertCircle size={20} />
                            ) : (
                                <Save size={20} />
                            )}
                            {isSaving ? 'Saving...' : saveStatus === 'success' ? 'Saved' : saveStatus === 'error' ? 'Failed' : 'Save Profile'}
                        </button>
                    </div>
                </div>
            </div>
        </section>
    );
};
