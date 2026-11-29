'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Brain, X, Save, Edit3, Loader2 } from 'lucide-react';
import { loadMemoryContext } from '@/actions/memory';
import { updateMicroMemoryContent } from '@/actions/memory-edit';
import { cn } from '@/lib/utils';

interface MindMapPanelProps {
    isOpen: boolean;
    onClose: () => void;
}

export function MindMapPanel({ isOpen, onClose }: MindMapPanelProps) {
    const [memory, setMemory] = useState('');
    const [metaMemory, setMetaMemory] = useState('');
    const [isEditing, setIsEditing] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setIsLoading(true);
            loadMemoryContext().then(res => {
                setMemory(res.micro || 'No recent memories yet.');
                setMetaMemory(res.meta || 'No core memories yet.');
                setIsLoading(false);
            });
        }
    }, [isOpen]);

    const handleSave = async () => {
        setIsSaving(true);
        const res = await updateMicroMemoryContent(memory);
        setIsSaving(false);
        if (res.success) {
            setIsEditing(false);
        } else {
            alert('Failed to update memory: ' + res.error);
        }
    };

    const handleClose = () => {
        if (typeof window !== 'undefined') {
            if (window.scrollX !== 0) window.scrollTo({ left: 0 });
            if (document.documentElement.scrollLeft !== 0) document.documentElement.scrollLeft = 0;
            if (document.body.scrollLeft !== 0) document.body.scrollLeft = 0;
        }
        onClose();
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={handleClose}
                        className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40"
                    />
                    {/* Drawer Clipping Container */}
                    <div className="fixed inset-0 z-50 pointer-events-none overflow-hidden flex justify-end">
                        <motion.div
                            initial={{ x: '100%', opacity: 0 }}
                            animate={{ x: 0, opacity: 1 }}
                            exit={{ x: '100%', opacity: 0 }}
                            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                            className="pointer-events-auto h-full w-full md:w-[480px] bg-bg-secondary/80 backdrop-blur-3xl border-l border-white/10 flex flex-col shadow-2xl relative"
                        >
                            <div className="flex items-center justify-between p-6 border-b border-white/5">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center text-purple-400">
                                        <Brain size={20} />
                                    </div>
                                    <div>
                                        <h2 className="text-xl font-bold text-white tracking-tight">Mind Map</h2>
                                        <p className="text-xs text-white/50">Transparent Memory Matrix</p>
                                    </div>
                                </div>
                                <button onClick={handleClose} className="p-2 rounded-full hover:bg-white/10 transition-colors text-white/70 hover:text-white cursor-pointer">
                                    <X size={20} />
                                </button>
                            </div>

                        <div className="flex-1 overflow-y-auto p-6 space-y-6">
                            {isLoading ? (
                                <div className="flex justify-center items-center h-32 text-white/50">
                                    <Loader2 className="w-6 h-6 animate-spin" />
                                </div>
                            ) : (
                                <>
                                    {/* Core Memories (Read-only) */}
                                    <div className="space-y-3">
                                        <h3 className="text-sm font-black uppercase tracking-widest text-amber-500/80">Core Crystallization</h3>
                                        <div className="p-4 rounded-2xl bg-black/20 border border-white/5 text-sm text-white/80 leading-relaxed font-mono whitespace-pre-wrap">
                                            {metaMemory}
                                        </div>
                                    </div>

                                    {/* Active Context (Editable) */}
                                    <div className="space-y-3">
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-sm font-black uppercase tracking-widest text-purple-400">Active Context</h3>
                                            {!isEditing ? (
                                                <button 
                                                    onClick={() => setIsEditing(true)}
                                                    className="flex items-center gap-1.5 text-xs text-purple-400 hover:text-purple-300 font-medium transition-colors"
                                                >
                                                    <Edit3 size={14} /> Edit
                                                </button>
                                            ) : (
                                                <button 
                                                    onClick={handleSave}
                                                    disabled={isSaving}
                                                    className="flex items-center gap-1.5 text-xs bg-purple-500 hover:bg-purple-600 text-white px-3 py-1.5 rounded-full font-medium transition-colors disabled:opacity-50"
                                                >
                                                    {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} 
                                                    Save Neural Weights
                                                </button>
                                            )}
                                        </div>

                                        {isEditing ? (
                                            <textarea 
                                                value={memory}
                                                onChange={e => setMemory(e.target.value)}
                                                className="w-full h-64 p-4 rounded-2xl bg-black/40 border border-purple-500/30 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 font-mono resize-none"
                                            />
                                        ) : (
                                            <div className="p-4 rounded-2xl bg-black/20 border border-white/5 text-sm text-white/80 leading-relaxed font-mono whitespace-pre-wrap">
                                                {memory}
                                            </div>
                                        )}
                                        <p className="text-[10px] text-white/40 italic">
                                            Edits made here instantly overwrite the AI's short-term context window.
                                        </p>
                                    </div>
                                </>
                            )}
                        </div>
                        </motion.div>
                    </div>
                </>
            )}
        </AnimatePresence>
    );
}
