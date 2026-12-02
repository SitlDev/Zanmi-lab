"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Plus, Archive, RotateCcw, MessageCircle, Crown } from 'lucide-react';
import { listCompanions, switchCompanion, archiveCompanion, restoreCompanion, type CompanionSummary } from '@/actions/companions';
import { reloadIntoChat } from '@/lib/companion-switch-client';
import { getPortraitById } from '@zanmi/core/types/portrait';
import { sanitizeMediaUrl } from '@/lib/utils/media';

function avatarFor(c: CompanionSummary): string | null {
    if (c.avatarUrl) return sanitizeMediaUrl(c.avatarUrl) || null;
    const g = (c.avatarGender === 'm' || c.avatarGender === 'nb' ? c.avatarGender : 'f') as any;
    return getPortraitById(c.avatarId, g, c.age || 30)?.imageUrl || null;
}

function lastSeen(iso: string | null): string {
    if (!iso) return 'No messages yet';
    const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
    return days <= 0 ? 'Talked today' : days === 1 ? 'Talked yesterday' : `Talked ${days} days ago`;
}

/** Multiple companions: switch, add, archive, restore. */
export default function CompanionsPage() {
    const [data, setData] = useState<Awaited<ReturnType<typeof listCompanions>> | null>(null);
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState('');

    const load = () => listCompanions().then(setData);
    useEffect(() => { load(); }, []);

    const act = async (id: string, fn: () => Promise<{ success: boolean; error?: string }>, after: () => void) => {
        setBusy(id);
        setError('');
        const r = await fn();
        setBusy(null);
        if (r.success) after(); else setError(r.error || 'Something went wrong.');
    };

    const active = data?.companions.filter((c) => !c.archived) || [];
    const archived = data?.companions.filter((c) => c.archived) || [];
    const atLimit = !!data && data.count >= data.limit;

    return (
        <div className="min-h-screen bg-bg-primary text-text-primary">
            <div className="max-w-3xl mx-auto px-4 py-6 pb-28">
                <Link href="/app/chat" className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-text-primary">
                    <ArrowLeft size={16} /> Back to chat
                </Link>
                <div className="flex items-end justify-between gap-3 mt-4">
                    <div>
                        <h1 className="font-display text-3xl">Your companions</h1>
                        {data && <p className="text-sm text-text-secondary mt-1">{data.count} of {data.limit} on your plan. Each one keeps its own chats, memories and photos.</p>}
                    </div>
                    {data && (atLimit && !data.isPaid ? (
                        <Link data-web-only href="/checkout?pack=zanmi_plus&interval=annual" className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-md bg-accent-warm text-black text-sm font-semibold">
                            <Crown size={14} /> Get Zanmi+ for more
                        </Link>
                    ) : (
                        <Link
                            href={atLimit ? '#' : '/onboarding?new=1'}
                            aria-disabled={atLimit}
                            onClick={(e) => { if (atLimit) { e.preventDefault(); setError('All your slots are in use. Archive a companion to add a new one.'); } }}
                            className={`shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold ${atLimit ? 'bg-surface text-text-muted' : 'bg-accent-primary text-white'}`}
                        >
                            <Plus size={14} /> New companion
                        </Link>
                    ))}
                </div>

                {error && <div className="mt-4 rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</div>}

                {!data ? (
                    <p className="text-sm text-text-muted mt-8">Loading…</p>
                ) : (
                    <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                        {active.map((c) => {
                            const img = avatarFor(c);
                            return (
                                <li key={c.id} className={`rounded-lg border p-4 flex gap-3 items-center ${c.active ? 'border-accent-primary bg-surface' : 'border-border bg-bg-secondary'}`}>
                                    {img ? <img src={img} alt="" className="w-14 h-14 rounded-full object-cover shrink-0" /> : <div className="w-14 h-14 rounded-full bg-surface shrink-0" />}
                                    <div className="flex-1 min-w-0">
                                        <div className="font-semibold truncate">{c.name}{c.age ? <span className="text-text-muted font-normal">, {c.age}</span> : null}</div>
                                        <div className="text-xs text-text-secondary">{c.active ? 'Chatting now' : lastSeen(c.lastMessageAt)}{c.phaseId ? ` · Phase ${c.phaseId}` : ''}</div>
                                    </div>
                                    {c.active ? (
                                        <Link href="/app/chat" className="p-2 rounded-md text-accent-primary hover:bg-surface" aria-label={`Chat with ${c.name}`}><MessageCircle size={18} /></Link>
                                    ) : (
                                        <div className="flex gap-1">
                                            <button disabled={busy === c.id} onClick={() => act(c.id, () => switchCompanion(c.id), reloadIntoChat)}
                                                className="px-3 py-1.5 rounded-md bg-accent-primary text-white text-xs font-semibold disabled:opacity-50">
                                                {busy === c.id ? 'Switching…' : 'Chat'}
                                            </button>
                                            <button disabled={busy === c.id} aria-label={`Archive ${c.name}`} title="Archive"
                                                onClick={() => { if (confirm(`Archive ${c.name}? Chats and memories are kept, and you can restore them later.`)) act(c.id, () => archiveCompanion(c.id), load); }}
                                                className="p-2 rounded-md text-text-muted hover:text-text-primary hover:bg-surface"><Archive size={15} /></button>
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}

                {archived.length > 0 && (
                    <section className="mt-10">
                        <h2 className="text-sm font-bold text-text-secondary">Archived</h2>
                        <ul className="mt-2 space-y-2">
                            {archived.map((c) => (
                                <li key={c.id} className="rounded-lg border border-border bg-bg-secondary p-3 flex items-center gap-3 opacity-80">
                                    <div className="flex-1 text-sm">{c.name} <span className="text-text-muted">· {lastSeen(c.lastMessageAt)}</span></div>
                                    <button disabled={busy === c.id} onClick={() => act(c.id, () => restoreCompanion(c.id), load)}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-border text-xs"><RotateCcw size={12} /> Restore</button>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </div>
        </div>
    );
}
