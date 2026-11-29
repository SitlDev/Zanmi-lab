"use client";

import React, { useState, useRef } from 'react';
import { Download, FileJson, AlertCircle, CheckCircle2, Image as ImageIcon, Sparkles, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { extractCharaMetadata } from '@/utils/png-metadata';
import { cn } from '@/lib/utils';
import { importCharacterCardAsNewCompanion } from '@/actions/character-card';
import { parseCharacterCard } from '@/lib/character-card-import';

const IMPORT_TIMEOUT_MS = 30_000;

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error(`${label} took too long. Please try again.`)), ms);
        p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
    });
}

export function SillyTavernImporter() {
    const [status, setStatus] = useState<'idle' | 'importing' | 'success' | 'error'>('idle');
    const [msg, setMsg] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    // A card becomes a NEW companion (server creation path). The current companion is never modified: if the
    // plan's companion limit is reached, the server refuses and we show why. No local store is touched unless
    // the new companion was really created.
    const processData = async (json: any) => {
        parseCharacterCard(json); // fail fast on a bad file, before any request

        const res = await importCharacterCardAsNewCompanion(json);
        if (!res.success) {
            throw new Error(res.error);
        }

        const loreNote = res.loreFailed
            ? ' Lorebook entries could not be saved.'
            : res.loreSaved ? ` ${res.loreSaved} lorebook entries added.` : '';
        setStatus('success');
        setMsg(`${res.name} was created as a new companion.${loreNote} Opening chat...`);
        // Reload so every store hydrates from the new companion row.
        setTimeout(() => { window.location.href = '/app/chat'; }, 1500);
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const input = e.target;
        const file = input.files?.[0];
        if (!file) return;

        setStatus('importing');
        try {
            const name = file.name.toLowerCase();
            let parsed: any;
            if (file.type === 'application/json' || name.endsWith('.json')) {
                parsed = JSON.parse(await withTimeout(file.text(), IMPORT_TIMEOUT_MS, 'Reading the file'));
            } else if (file.type === 'image/png' || name.endsWith('.png')) {
                parsed = await withTimeout(extractCharaMetadata(file), IMPORT_TIMEOUT_MS, 'Reading the card');
            } else {
                throw new Error("Unsupported file type. Please use .json or .png character cards.");
            }
            await withTimeout(processData(parsed), IMPORT_TIMEOUT_MS, 'Saving the card');
        } catch (err: any) {
            console.error(err);
            setStatus('error');
            setMsg(err?.message || "The sync field rejected this file.");
        } finally {
            // Let the same file be picked again, and never leave the spinner up.
            input.value = '';
            setStatus((s) => (s === 'importing' ? 'idle' : s));
        }
    };

    return (
        <div className="p-8 rounded-[3rem] bg-surface/30 border border-border/40 backdrop-blur-xl space-y-8 relative overflow-hidden group">
            {/* Background Glow */}
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-accent-primary/10 blur-[100px] rounded-full group-hover:bg-accent-primary/20 transition-all duration-1000" />
            
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-5">
                    <div className="p-4 rounded-2xl bg-gradient-to-br from-accent-primary/20 to-accent-secondary/5 text-accent-primary shadow-inner">
                        <Download size={28} className="animate-pulse" />
                    </div>
                    <div>
                        <h3 className="text-heading font-display tracking-tight flex items-center gap-2">
                            Import Character Cards
                            <Sparkles size={14} className="text-accent-primary opacity-50" />
                        </h3>
                        <p className="text-small text-text-secondary italic font-medium opacity-80">Import a companion card (.png or .json file) from SillyTavern or other sites. It creates a new companion; your current companion is never changed.</p>
                    </div>
                </div>
            </div>

            <div 
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                    "relative group/drop cursor-pointer transition-all duration-500",
                    status === 'importing' ? "pointer-events-none" : ""
                )}
            >
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,.png"
                    onChange={handleFileUpload}
                    className="hidden"
                />
                
                <div className={cn(
                    "flex flex-col items-center justify-center gap-4 p-12 border-2 border-dashed rounded-[2.5rem] transition-all duration-500",
                    status === 'idle' && "border-border/20 bg-surface/20 group-hover/drop:border-accent-primary/40 group-hover/drop:bg-accent-primary/5",
                    status === 'importing' && "border-accent-primary/40 bg-accent-primary/5 animate-pulse",
                    status === 'success' && "border-success/40 bg-success/5",
                    status === 'error' && "border-danger/40 bg-danger/5"
                )}>
                    <AnimatePresence mode="wait">
                        {status === 'importing' ? (
                            <motion.div
                                key="importing"
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.8 }}
                                className="flex flex-col items-center gap-4"
                            >
                                <Loader2 className="text-accent-primary animate-spin" size={32} />
                                <span className="text-micro font-black uppercase tracking-widest text-accent-primary">Syncing...</span>
                            </motion.div>
                        ) : (
                            <motion.div
                                key="idle"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="flex flex-col items-center gap-4 text-center"
                            >
                                <div className="flex gap-4">
                                    <FileJson className="text-text-muted group-hover/drop:text-accent-primary transition-all duration-500 scale-125" />
                                    <ImageIcon className="text-text-muted group-hover/drop:text-accent-primary transition-all duration-500 scale-125 delay-75" />
                                </div>
                                <div className="space-y-1">
                                    <p className="text-small font-bold text-text-muted group-hover/drop:text-text-primary transition-colors">
                                        Drop Card or Click to Browse
                                    </p>
                                    <p className="text-[10px] text-text-muted/60 font-black uppercase tracking-[0.2em]">.json or .png compatible</p>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            <AnimatePresence>
                {status !== 'idle' && status !== 'importing' && (
                    <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className={cn(
                            "flex items-center gap-4 p-5 rounded-2xl text-micro font-bold uppercase tracking-widest border shadow-xl backdrop-blur-md",
                            status === 'success' 
                                ? 'bg-success/10 text-success border-success/20 shadow-success/5' 
                                : 'bg-danger/10 text-danger border-danger/20 shadow-danger/5'
                        )}
                    >
                        {status === 'success' ? (
                            <div className="p-2 rounded-lg bg-success/20"><CheckCircle2 size={18} /></div>
                        ) : (
                            <div className="p-2 rounded-lg bg-danger/20"><AlertCircle size={18} /></div>
                        )}
                        <span className="flex-1 leading-relaxed">{msg}</span>
                        <button 
                            onClick={(e) => { e.stopPropagation(); setStatus('idle'); }}
                            className="p-2 hover:bg-black/10 rounded-full transition-colors"
                        >
                            <Sparkles size={14} className="opacity-40" />
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
