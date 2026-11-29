"use client";

import React, { useRef, useState } from 'react';
import { Play, Pause, Check, Loader2, Wand2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { previewCompanionVoices, chooseCompanionVoice } from '@/actions/voice';

/** Settings card: hear three voices designed from the companion's profile (plus an optional note) and keep one. */
export function VoicePicker({ companionName, locked, onLocked }: { companionName: string; locked: boolean; onLocked: () => void }) {
    const [note, setNote] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState<string | null>(null);
    const [previews, setPreviews] = useState<{ id: string; audio: string }[]>([]);
    const [playing, setPlaying] = useState<string | null>(null);
    const [chosen, setChosen] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    const stop = () => {
        audioRef.current?.pause();
        setPlaying(null);
    };

    const hear = async () => {
        if (locked) return onLocked();
        stop();
        setLoading(true);
        setMessage(null);
        setChosen(null);
        const res = await previewCompanionVoices(note).catch(() => ({ success: false, error: 'Something went wrong. Try again.' } as const));
        setLoading(false);
        if (!res.success || !('previews' in res) || !res.previews) {
            setPreviews([]);
            setMessage(('error' in res && res.error) || 'Something went wrong. Try again.');
            return;
        }
        setPreviews(res.previews);
    };

    const toggle = (p: { id: string; audio: string }) => {
        if (playing === p.id) return stop();
        audioRef.current?.pause();
        const a = new Audio(p.audio);
        audioRef.current = a;
        a.onended = () => setPlaying(null);
        a.play().then(() => setPlaying(p.id)).catch(() => setPlaying(null));
    };

    const keep = async (id: string) => {
        stop();
        setSaving(id);
        setMessage(null);
        const res = await chooseCompanionVoice(id).catch(() => ({ success: false, error: 'Couldn’t save that voice. Try again.' } as const));
        setSaving(null);
        if (res.success) {
            setChosen(id);
            setMessage(`Saved. ${companionName} will use this voice in voice notes and calls.`);
        } else {
            setMessage(('error' in res && res.error) || 'Couldn’t save that voice.');
        }
    };

    return (
        <div className="p-4 rounded-2xl border border-white/5 bg-surface/30 space-y-3">
            <div className="space-y-0.5">
                <p className="font-bold text-xs text-text-primary">{companionName}&apos;s voice</p>
                <p className="text-[10px] text-text-muted">
                    Made from {companionName}&apos;s age, home and personality. Hear three options and keep the one that fits.
                </p>
            </div>
            <input
                type="text"
                maxLength={160}
                placeholder="Optional: describe it (e.g. soft and breathy, low and husky)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-bg-primary border border-white/10 text-xs text-text-primary focus:outline-none focus:border-accent-primary/50"
            />
            <button
                type="button"
                onClick={hear}
                disabled={loading}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-accent-primary text-white text-xs font-semibold disabled:opacity-60"
            >
                {loading ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
                {loading ? 'Making voices…' : previews.length ? 'Hear 3 new voices' : 'Hear 3 voices'}
            </button>

            {previews.length > 0 && (
                <div className="space-y-2">
                    {previews.map((p, i) => (
                        <div
                            key={p.id}
                            className={cn(
                                'flex items-center justify-between gap-3 p-2.5 rounded-xl border',
                                chosen === p.id ? 'border-accent-primary/60 bg-accent-primary/10' : 'border-white/5 bg-surface/20',
                            )}
                        >
                            <button
                                type="button"
                                onClick={() => toggle(p)}
                                className="inline-flex items-center gap-2 text-xs font-medium text-text-primary"
                                aria-label={playing === p.id ? `Pause voice ${i + 1}` : `Play voice ${i + 1}`}
                            >
                                <span className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center">
                                    {playing === p.id ? <Pause size={12} /> : <Play size={12} />}
                                </span>
                                Voice {i + 1}
                            </button>
                            {chosen === p.id ? (
                                <span className="inline-flex items-center gap-1 text-[11px] text-accent-primary font-semibold"><Check size={12} /> In use</span>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => keep(p.id)}
                                    disabled={!!saving}
                                    className="px-3 py-1.5 rounded-lg border border-white/10 text-[11px] font-semibold text-text-primary hover:border-accent-primary/50 disabled:opacity-50"
                                >
                                    {saving === p.id ? 'Saving…' : 'Use this voice'}
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}
            {message && <p className="text-[11px] text-text-muted">{message}</p>}
        </div>
    );
}
