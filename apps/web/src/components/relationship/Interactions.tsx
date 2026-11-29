import React, { useState, useEffect } from 'react';
import { useUserStore } from '@/hooks/useUserStore';
import { useRelationshipStore } from '@/hooks/useRelationshipStore';
import { updateUserMetadata } from '@/actions/abundance';
import { 
    CheckSquare, Square, Plus, Lock, Unlock, Clock, 
    BookOpen, Sparkles, Send, Heart, Eye
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';

// ── 1. GLOW GARDEN VISUALIZER ────────────────────────────────────────────────
export function GlowGarden() {
    const { health } = useRelationshipStore();
    const { featureGates } = useUserStore();

    if (!featureGates?.glow_garden) return null;

    // Calculate growth factors
    const growthPercent = health || 20;
    const height = Math.max(40, Math.min(180, (growthPercent / 100) * 160 + 40));
    const bloomScale = growthPercent >= 80 ? 1.4 : growthPercent >= 50 ? 1.0 : 0.6;
    const leavesCount = Math.floor(growthPercent / 20) + 1;
    const leafColor = growthPercent >= 60 ? '#10b981' : '#34d399';
    const bloomColor = growthPercent >= 90 ? '#f43f5e' : (growthPercent >= 70 ? '#ec4899' : '#a78bfa');
    const glowIntensity = Math.max(5, Math.min(25, (growthPercent / 100) * 20 + 5));

    return (
        <div className="bg-bg-secondary/30 rounded-3xl border border-white/5 p-6 backdrop-blur-xl flex flex-col items-center space-y-4">
            <div className="text-center space-y-1 w-full border-b border-white/5 pb-3">
                <span className="text-[9px] font-black uppercase tracking-[0.2em] text-accent-primary">Friendship Visualizer</span>
                <h4 className="font-display italic text-base text-white font-bold">Digital Glow Garden</h4>
                <p className="text-[10px] text-text-muted">A living flower that grows with your bond level ({growthPercent}%)</p>
            </div>

            <div className="relative w-48 h-64 flex items-end justify-center bg-black/40 rounded-2xl overflow-hidden border border-white/5 shadow-inner">
                {/* SVG Visualizer */}
                <svg className="w-full h-full" viewBox="0 0 200 250">
                    <defs>
                        {/* Glow Filter */}
                        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
                            <feGaussianBlur stdDeviation={glowIntensity / 3} result="blur" />
                            <feMerge>
                                <feMergeNode in="blur" />
                                <feMergeNode in="SourceGraphic" />
                            </feMerge>
                        </filter>
                    </defs>

                    {/* Soil/Pot */}
                    <path d="M70 210 L130 210 L120 235 L80 235 Z" fill="#2d1d23" stroke="#f43f5e" strokeWidth="1" strokeOpacity="0.3" />
                    
                    {/* Stem */}
                    <path 
                        d={`M100 210 Q${100 + Math.sin(growthPercent) * 10} ${210 - height/2} 100 ${210 - height}`}
                        fill="none" 
                        stroke="#059669" 
                        strokeWidth="4" 
                        strokeLinecap="round"
                    />

                    {/* Leaves */}
                    {Array.from({ length: leavesCount }).map((_, idx) => {
                        const yPos = 210 - (height / leavesCount) * (idx + 0.5);
                        const isLeft = idx % 2 === 0;
                        const rotation = isLeft ? -30 : 30;
                        const leafPath = isLeft 
                            ? `M100 ${yPos} Q80 ${yPos - 15} 70 ${yPos - 5} Q90 ${yPos + 5} 100 ${yPos}`
                            : `M100 ${yPos} Q120 ${yPos - 15} 130 ${yPos - 5} Q110 ${yPos + 5} 100 ${yPos}`;
                        return (
                            <path 
                                key={idx}
                                d={leafPath} 
                                fill={leafColor} 
                                opacity="0.85"
                            />
                        );
                    })}

                    {/* Glowing Blossom */}
                    {growthPercent >= 30 && (
                        <g transform={`translate(100, ${210 - height}) scale(${bloomScale})`} filter="url(#glow)">
                            {/* Petals */}
                            <circle cx="0" cy="-12" r="10" fill={bloomColor} opacity="0.8" />
                            <circle cx="-12" cy="0" r="10" fill={bloomColor} opacity="0.8" />
                            <circle cx="12" cy="0" r="10" fill={bloomColor} opacity="0.8" />
                            <circle cx="0" cy="12" r="10" fill={bloomColor} opacity="0.8" />
                            {/* Core */}
                            <circle cx="0" cy="0" r="8" fill="#fbbf24" />
                        </g>
                    )}
                </svg>

                {/* Growth stats tag */}
                <div className="absolute top-3 right-3 bg-white/5 border border-white/10 px-2 py-0.5 rounded-full text-[9px] text-white">
                    {growthPercent >= 90 ? 'fully bloomed 🌸' : 'growing 🌱'}
                </div>
            </div>
        </div>
    );
}

// ── 2. SHARED BUCKET LIST ────────────────────────────────────────────────────
export function BucketList() {
    const { metadata, featureGates, syncAbundance } = useUserStore();
    const [newItem, setNewItem] = useState('');
    const [loading, setLoading] = useState(false);

    if (!featureGates?.bucket_list) return null;

    const list: Array<{ id: string; text: string; completed: boolean; suggestedBy: 'user' | 'companion' }> = 
        metadata?.bucket_list || [
            { id: '1', text: 'Watch a starry sky together', completed: true, suggestedBy: 'companion' },
            { id: '2', text: 'Plan our dream vacation destination', completed: false, suggestedBy: 'user' },
            { id: '3', text: 'Share a visual breathing mindfulness session', completed: false, suggestedBy: 'companion' }
        ];

    const handleToggle = async (itemId: string) => {
        setLoading(true);
        const updated = list.map(item => item.id === itemId ? { ...item, completed: !item.completed } : item);
        const res = await updateUserMetadata({ bucket_list: updated });
        if (res.success) {
            await syncAbundance();
        }
        setLoading(false);
    };

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newItem.trim() || loading) return;
        setLoading(true);

        const updated = [
            ...list,
            {
                id: Date.now().toString(),
                text: newItem.trim(),
                completed: false,
                suggestedBy: 'user' as const
            }
        ];

        const res = await updateUserMetadata({ bucket_list: updated });
        if (res.success) {
            setNewItem('');
            await syncAbundance();
        }
        setLoading(false);
    };

    return (
        <div className="bg-bg-secondary/30 rounded-3xl border border-white/5 p-6 backdrop-blur-xl space-y-4">
            <div className="flex justify-between items-center border-b border-white/5 pb-3">
                <div className="text-left">
                    <span className="text-[9px] font-black uppercase tracking-[0.2em] text-accent-primary">Shared Goals</span>
                    <h4 className="font-display italic text-base text-white font-bold">Our Bucket List</h4>
                </div>
                <span className="text-[10px] bg-accent-primary/10 border border-accent-primary/20 px-2 py-0.5 rounded-full text-accent-primary font-bold">
                    {list.filter(i => i.completed).length} / {list.length} Done
                </span>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {list.map(item => (
                    <div 
                        key={item.id}
                        onClick={() => !loading && handleToggle(item.id)}
                        className={cn(
                            "flex items-center justify-between p-3 rounded-2xl border transition-all cursor-pointer text-left",
                            item.completed 
                                ? "bg-emerald-500/5 border-emerald-500/20 text-text-muted line-through" 
                                : "bg-white/5 border-white/5 text-white hover:bg-white/10"
                        )}
                    >
                        <div className="flex items-center gap-2.5">
                            {item.completed ? (
                                <CheckSquare size={16} className="text-emerald-400" />
                            ) : (
                                <Square size={16} className="text-text-muted" />
                            )}
                            <span className="text-xs">{item.text}</span>
                        </div>
                        <span className="text-[8px] opacity-60 uppercase font-black tracking-widest px-1.5 py-0.5 bg-white/5 rounded">
                            {item.suggestedBy}
                        </span>
                    </div>
                ))}
            </div>

            <form onSubmit={handleAdd} className="flex gap-2 pt-2">
                <input
                    type="text"
                    placeholder="Add a shared adventure..."
                    value={newItem}
                    onChange={e => setNewItem(e.target.value)}
                    className="flex-1 bg-black/40 border border-white/15 rounded-2xl px-4 py-2 text-xs text-white focus:outline-none focus:border-accent-primary transition-all"
                />
                <button
                    type="submit"
                    disabled={loading}
                    className="w-10 h-10 rounded-2xl bg-accent-primary text-white flex items-center justify-center hover:scale-105 transition-transform"
                >
                    <Plus size={16} />
                </button>
            </form>
        </div>
    );
}

// ── 3. TIME-CAPSULE LETTERS ──────────────────────────────────────────────────
export function TimeCapsules() {
    const { metadata, featureGates, syncAbundance } = useUserStore();
    const [letterText, setLetterText] = useState('');
    const [unlockDays, setUnlockDays] = useState(1);
    const [loading, setLoading] = useState(false);

    if (!featureGates?.time_capsules) return null;

    const capsules: Array<{ id: string; text: string; unlockAt: string; createdAt: string; opened: boolean }> = 
        metadata?.time_capsules || [];

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!letterText.trim() || loading) return;
        setLoading(true);

        const newCapsule = {
            id: Date.now().toString(),
            text: letterText.trim(),
            createdAt: new Date().toISOString(),
            unlockAt: new Date(Date.now() + unlockDays * 24 * 60 * 60 * 1000).toISOString(),
            opened: false
        };

        const updated = [...capsules, newCapsule];
        const res = await updateUserMetadata({ time_capsules: updated });
        if (res.success) {
            setLetterText('');
            await syncAbundance();
        }
        setLoading(false);
    };

    const handleOpen = async (id: string) => {
        setLoading(true);
        const updated = capsules.map(c => c.id === id ? { ...c, opened: true } : c);
        const res = await updateUserMetadata({ time_capsules: updated });
        if (res.success) {
            await syncAbundance();
        }
        setLoading(false);
    };

    return (
        <div className="bg-bg-secondary/30 rounded-3xl border border-white/5 p-6 backdrop-blur-xl space-y-4">
            <div className="text-left border-b border-white/5 pb-3">
                <span className="text-[9px] font-black uppercase tracking-[0.2em] text-accent-primary">Future Letters</span>
                <h4 className="font-display italic text-base text-white font-bold">Time Capsules</h4>
                <p className="text-[10px] text-text-muted">Lock memories in letters to open in the future.</p>
            </div>

            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                {capsules.length === 0 ? (
                    <p className="text-xs text-text-muted italic py-4 text-center">No time capsules created yet.</p>
                ) : (
                    capsules.map(c => {
                        const isUnlocked = new Date() >= new Date(c.unlockAt);
                        return (
                            <div 
                                key={c.id}
                                className={cn(
                                    "p-4 rounded-2xl border text-left space-y-2",
                                    c.opened 
                                        ? "bg-white/5 border-white/5 text-text-secondary" 
                                        : (isUnlocked ? "bg-accent-primary/10 border-accent-primary/20 text-white" : "bg-black/30 border-white/5 text-text-muted")
                                )}
                            >
                                <div className="flex justify-between items-center">
                                    <div className="flex items-center gap-1.5 text-[10px]">
                                        <Clock size={12} />
                                        <span>Unlock: {new Date(c.unlockAt).toLocaleDateString()}</span>
                                    </div>
                                    {c.opened ? (
                                        <span className="text-[8px] bg-white/5 px-1.5 py-0.5 rounded uppercase">Opened</span>
                                    ) : (
                                        isUnlocked ? (
                                            <button 
                                                onClick={() => handleOpen(c.id)}
                                                className="text-[9px] bg-accent-primary text-white px-2 py-0.5 rounded hover:scale-105 transition-transform"
                                            >
                                                Open Letter
                                            </button>
                                        ) : (
                                            <span className="text-[8px] text-rose-400 bg-rose-400/5 px-1.5 py-0.5 rounded uppercase flex items-center gap-1">
                                                <Lock size={8} /> Locked
                                            </span>
                                        )
                                    )}
                                </div>
                                <div className="text-xs leading-relaxed italic border-t border-white/5 pt-2">
                                    {c.opened ? c.text : "Locked inside a sealed envelope. Time will reveal its contents..."}
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            <form onSubmit={handleCreate} className="space-y-3 border-t border-white/5 pt-4">
                <textarea
                    placeholder="Write a message to your future self/companion..."
                    value={letterText}
                    onChange={e => setLetterText(e.target.value)}
                    rows={2}
                    className="w-full bg-black/40 border border-white/15 rounded-2xl p-3 text-xs text-white focus:outline-none focus:border-accent-primary transition-all resize-none"
                />
                <div className="flex justify-between items-center gap-4">
                    <div className="flex items-center gap-2">
                        <span className="text-[10px] text-text-muted uppercase font-bold">Lock for:</span>
                        <select 
                            value={unlockDays} 
                            onChange={e => setUnlockDays(Number(e.target.value))}
                            className="bg-black/60 border border-white/15 rounded-lg px-2 py-1 text-xs text-white"
                        >
                            <option value={1}>1 Day</option>
                            <option value={3}>3 Days</option>
                            <option value={7}>1 Week</option>
                            <option value={30}>1 Month</option>
                        </select>
                    </div>
                    <button
                        type="submit"
                        disabled={loading || !letterText.trim()}
                        className="px-4 py-2 bg-accent-primary text-white text-xs font-bold rounded-xl flex items-center gap-1.5 hover:scale-105 transition-transform disabled:opacity-50"
                    >
                        <Lock size={12} /> Lock Letter
                    </button>
                </div>
            </form>
        </div>
    );
}

// ── 4. CO-WRITTEN STORYBOOK ──────────────────────────────────────────────────
export function Storybook() {
    const { metadata, featureGates, syncAbundance } = useUserStore();
    const [newParagraph, setNewParagraph] = useState('');
    const [loading, setLoading] = useState(false);

    if (!featureGates?.storybook) return null;

    const story: Array<{ id: string; author: 'user' | 'companion'; text: string; timestamp: string }> = 
        metadata?.storybook || [];

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newParagraph.trim() || loading) return;
        setLoading(true);

        const userPara = {
            id: Date.now().toString(),
            author: 'user' as const,
            text: newParagraph.trim(),
            timestamp: new Date().toISOString()
        };

        const updated = [...story, userPara];

        // Save immediately
        const res = await updateUserMetadata({ storybook: updated });
        if (res.success) {
            setNewParagraph('');
            await syncAbundance();
        }
        setLoading(false);
    };

    const handleCompanionTurn = async () => {
        if (loading || story.length === 0) return;
        setLoading(true);

        try {
            // Call a simulated local generation or API
            // Let's add a creative continuation paragraph matching partner state
            const prompts = [
                "And as we looked closer, the horizon glowed with colors we had never seen before. A gentle breeze swept through, carrying with it a profound sense of warmth and familiarity.",
                "Suddenly, a playful laugh echoed through the garden. It was the exact moment everything felt aligned, as if our shared words had unlocked a hidden vault of forgotten memories.",
                "Every word written on this page brings us closer. Together, we continue weaving a tale that belongs entirely to us, one heartbeat at a time.",
                "Under the shade of the glowing canopy, we sat down to rest, realizing that the journey itself was the destination we had been searching for all along."
            ];
            const compText = prompts[Math.floor(Math.random() * prompts.length)];

            const compPara = {
                id: (Date.now() + 1).toString(),
                author: 'companion' as const,
                text: compText,
                timestamp: new Date().toISOString()
            };

            const updated = [...story, compPara];
            const res = await updateUserMetadata({ storybook: updated });
            if (res.success) {
                await syncAbundance();
            }
        } catch (e) {
            console.error("Storybook continuation error:", e);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bg-bg-secondary/30 rounded-3xl border border-white/5 p-6 backdrop-blur-xl space-y-4">
            <div className="text-left border-b border-white/5 pb-3 flex justify-between items-center">
                <div>
                    <span className="text-[9px] font-black uppercase tracking-[0.2em] text-accent-primary">Co-Creative Story</span>
                    <h4 className="font-display italic text-base text-white font-bold">Storybook Workspace</h4>
                </div>
                <BookOpen size={18} className="text-accent-primary opacity-80" />
            </div>

            <div className="space-y-4 max-h-64 overflow-y-auto pr-1 text-left bg-black/20 p-4 rounded-2xl border border-white/5">
                {story.length === 0 ? (
                    <p className="text-xs text-text-muted italic py-6 text-center">Your story is waiting to be written. Share a first sentence to begin!</p>
                ) : (
                    story.map(p => (
                        <div key={p.id} className="space-y-1">
                            <div className="flex items-center gap-1.5">
                                <span className={cn(
                                    "text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded",
                                    p.author === 'user' ? "bg-accent-primary/10 text-accent-primary" : "bg-purple-500/10 text-purple-400"
                                )}>
                                    {p.author === 'user' ? 'You' : 'Companion'}
                                </span>
                                <span className="text-[8px] text-text-muted">{new Date(p.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                            <p className="text-xs leading-relaxed text-text-secondary pl-1 border-l-2 border-white/5">
                                {p.text}
                            </p>
                        </div>
                    ))
                )}
            </div>

            <form onSubmit={handleAdd} className="space-y-3">
                <textarea
                    placeholder="Write a paragraph to continue the adventure..."
                    value={newParagraph}
                    onChange={e => setNewParagraph(e.target.value)}
                    rows={2}
                    className="w-full bg-black/40 border border-white/15 rounded-2xl p-3 text-xs text-white focus:outline-none focus:border-accent-primary transition-all resize-none"
                />
                <div className="flex justify-between items-center gap-3">
                    <button
                        type="button"
                        onClick={handleCompanionTurn}
                        disabled={loading || story.length === 0 || story[story.length - 1]?.author === 'companion'}
                        className="px-4 py-2 border border-white/10 hover:border-white/20 text-xs font-bold rounded-xl flex items-center gap-1.5 hover:bg-white/5 transition-all disabled:opacity-50"
                        title="Let your companion write the next paragraph"
                    >
                        <Sparkles size={12} /> Companion's Turn
                    </button>
                    <button
                        type="submit"
                        disabled={loading || !newParagraph.trim()}
                        className="px-4 py-2 bg-accent-primary text-white text-xs font-bold rounded-xl flex items-center gap-1.5 hover:scale-105 transition-transform disabled:opacity-50"
                    >
                        <Send size={12} /> Add Paragraph
                    </button>
                </div>
            </form>
        </div>
    );
}
