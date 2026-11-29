"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Pin, PinOff, Trash2, Pencil, Check, X, Plus, Search, KeyRound } from 'lucide-react';
import {
    listJournalFacts,
    addJournalFact,
    updateJournalFact,
    deleteJournalFact,
    type JournalFact,
} from '@/actions/memory-journal';
import { useLoreStore } from '@/hooks/useLoreStore';
import { useOnboardingStore } from '@/hooks/useOnboardingStore';

/**
 * Memory Journal: everything the companion remembers about the user, editable.
 * - "About you": learned facts (pin, edit, delete, add your own).
 * - "Keyword memories": lorebook entries recalled when their keyword comes up in chat.
 */
export default function MemoryJournalPage() {
    const { data } = useOnboardingStore();
    const name = data.partnerName || 'Your companion';

    const [facts, setFacts] = useState<JournalFact[]>([]);
    const [loading, setLoading] = useState(true);
    const [query, setQuery] = useState('');
    const [editingId, setEditingId] = useState<string | null>(null);
    const [draft, setDraft] = useState({ topic: '', detail: '' });
    const [newFact, setNewFact] = useState({ topic: '', detail: '' });
    const [error, setError] = useState('');

    const lore = useLoreStore();
    const [newLore, setNewLore] = useState({ key: '', value: '' });

    useEffect(() => {
        listJournalFacts().then((r) => { setFacts(r.facts); setLoading(false); });
        lore.loadFromDB();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return facts;
        return facts.filter((f) => f.topic.toLowerCase().includes(q) || f.detail.toLowerCase().includes(q));
    }, [facts, query]);

    const run = async (p: Promise<{ success: boolean; error?: string }>, onOk: () => void) => {
        setError('');
        const r = await p;
        if (r.success) onOk(); else setError(r.error || 'Something went wrong.');
    };

    const field = 'w-full rounded-md border border-border bg-bg-secondary p-2.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-primary';
    const iconBtn = 'p-2 rounded-md text-text-secondary hover:text-text-primary hover:bg-surface';

    return (
        <div className="min-h-screen bg-bg-primary text-text-primary">
            <div className="max-w-3xl mx-auto px-4 py-6 pb-28">
                <Link href="/app/chat" className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-text-primary">
                    <ArrowLeft size={16} /> Back to chat
                </Link>
                <h1 className="font-display text-3xl mt-4">Memory Journal</h1>
                <p className="text-sm text-text-secondary mt-1">
                    What {name} remembers. Fix anything that&apos;s wrong, pin what matters most, or add something new.
                </p>

                {error && <div className="mt-4 rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</div>}

                {/* Add a memory */}
                <section className="mt-6 rounded-lg border border-border bg-surface p-4 space-y-2">
                    <h2 className="text-sm font-bold">Add a memory</h2>
                    <input className={field} placeholder="Topic (e.g. My sister)" value={newFact.topic} maxLength={120}
                        onChange={(e) => setNewFact({ ...newFact, topic: e.target.value })} />
                    <textarea className={field} rows={2} placeholder={`What should ${name} remember?`} value={newFact.detail} maxLength={1000}
                        onChange={(e) => setNewFact({ ...newFact, detail: e.target.value })} />
                    <button
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-accent-primary text-white text-sm font-semibold disabled:opacity-50"
                        disabled={!newFact.detail.trim()}
                        onClick={() => run(addJournalFact(newFact).then((r: any) => { if (r.success) setFacts((f) => [r.fact, ...f]); return r; }), () => setNewFact({ topic: '', detail: '' }))}
                    >
                        <Plus size={14} /> Save memory
                    </button>
                </section>

                {/* About you */}
                <section className="mt-8">
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="text-lg font-display">About you <span className="text-text-muted text-sm">({facts.length})</span></h2>
                        <label className="relative">
                            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
                            <input className={`${field} pl-8 w-44`} placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
                        </label>
                    </div>

                    {loading ? (
                        <p className="text-sm text-text-muted mt-4">Loading memories…</p>
                    ) : shown.length === 0 ? (
                        <p className="text-sm text-text-muted mt-4">{query ? 'No memories match.' : `${name} hasn't saved anything yet. Keep chatting, or add one above.`}</p>
                    ) : (
                        <ul className="mt-3 space-y-2">
                            {shown.map((f) => (
                                <li key={f.id} className="rounded-lg border border-border bg-bg-secondary p-3">
                                    {editingId === f.id ? (
                                        <div className="space-y-2">
                                            <input className={field} value={draft.topic} maxLength={120} onChange={(e) => setDraft({ ...draft, topic: e.target.value })} />
                                            <textarea className={field} rows={3} value={draft.detail} maxLength={1000} onChange={(e) => setDraft({ ...draft, detail: e.target.value })} />
                                            <div className="flex gap-2">
                                                <button className={iconBtn} aria-label="Save" onClick={() => run(updateJournalFact(f.id, draft), () => {
                                                    setFacts((all) => all.map((x) => x.id === f.id ? { ...x, topic: draft.topic.trim() || x.topic, detail: draft.detail.trim() } : x));
                                                    setEditingId(null);
                                                })}><Check size={16} /></button>
                                                <button className={iconBtn} aria-label="Cancel" onClick={() => setEditingId(null)}><X size={16} /></button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex items-start gap-2">
                                            <div className="flex-1 min-w-0">
                                                <div className="text-xs font-semibold text-accent-primary flex items-center gap-1">
                                                    {f.pinned && <Pin size={11} />}{f.topic}
                                                </div>
                                                <p className="text-sm text-text-primary mt-0.5 whitespace-pre-wrap break-words">{f.detail}</p>
                                                {f.createdAt && <div className="text-[11px] text-text-muted mt-1">{new Date(f.createdAt).toLocaleDateString()}</div>}
                                            </div>
                                            <button className={iconBtn} aria-label={f.pinned ? 'Unpin' : 'Pin'} onClick={() => run(updateJournalFact(f.id, { pinned: !f.pinned }), () =>
                                                setFacts((all) => all.map((x) => x.id === f.id ? { ...x, pinned: !f.pinned } : x)))}>
                                                {f.pinned ? <PinOff size={15} /> : <Pin size={15} />}
                                            </button>
                                            <button className={iconBtn} aria-label="Edit" onClick={() => { setEditingId(f.id); setDraft({ topic: f.topic, detail: f.detail }); }}><Pencil size={15} /></button>
                                            <button className={iconBtn} aria-label="Delete" onClick={() => {
                                                if (!confirm(`Delete this memory? ${name} will forget it.`)) return;
                                                run(deleteJournalFact(f.id), () => setFacts((all) => all.filter((x) => x.id !== f.id)));
                                            }}><Trash2 size={15} /></button>
                                        </div>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                {/* Keyword memories (lorebook) */}
                <section className="mt-10">
                    <h2 className="text-lg font-display flex items-center gap-2"><KeyRound size={16} /> Keyword memories</h2>
                    <p className="text-xs text-text-secondary mt-1">
                        Recalled only when a keyword comes up in chat. Separate several keywords with commas.
                    </p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-[180px_1fr_auto]">
                        <input className={field} placeholder="Keywords (e.g. Max, my dog)" value={newLore.key} onChange={(e) => setNewLore({ ...newLore, key: e.target.value })} />
                        <input className={field} placeholder="What to remember" value={newLore.value} onChange={(e) => setNewLore({ ...newLore, value: e.target.value })} />
                        <button
                            className="px-4 py-2 rounded-md bg-accent-primary text-white text-sm font-semibold disabled:opacity-50"
                            disabled={!newLore.key.trim() || !newLore.value.trim()}
                            onClick={async () => { await lore.addEntry({ key: newLore.key.trim(), value: newLore.value.trim() }); setNewLore({ key: '', value: '' }); }}
                        >Add</button>
                    </div>
                    <ul className="mt-3 space-y-2">
                        {lore.entries.map((e) => (
                            <li key={e.id} className="rounded-lg border border-border bg-bg-secondary p-3 flex items-start gap-2">
                                <div className="flex-1 min-w-0">
                                    <div className="text-xs font-semibold text-accent-warm">{e.key}</div>
                                    <p className="text-sm break-words">{e.value}</p>
                                </div>
                                <label className="text-xs text-text-secondary flex items-center gap-1 pt-1">
                                    <input type="checkbox" checked={e.isEnabled} onChange={() => lore.updateEntry(e.id, { isEnabled: !e.isEnabled })} /> On
                                </label>
                                <button className={iconBtn} aria-label="Delete" onClick={() => lore.removeEntry(e.id)}><Trash2 size={15} /></button>
                            </li>
                        ))}
                    </ul>
                </section>
            </div>
        </div>
    );
}
