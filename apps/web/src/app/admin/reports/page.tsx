"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { listMessageReports, setMessageReportStatus } from '@/actions/message-reports';
import { REPORT_REASONS } from '@/lib/message-reports';

const reasonLabel = (id: string) => REPORT_REASONS.find((r) => r.id === id)?.label || id;

/** Admin: messages users reported (App Store guideline 1.2). */
export default function ReportsAdminPage() {
    const [filter, setFilter] = useState<'open' | 'all'>('open');
    const [data, setData] = useState<{ success: boolean; reports: any[] } | null>(null);

    const load = () => listMessageReports(filter).then(setData);
    useEffect(() => { load(); // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filter]);

    const mark = async (id: string, status: 'reviewed' | 'actioned' | 'dismissed') => {
        await setMessageReportStatus(id, status);
        load();
    };

    return (
        <div className="min-h-screen bg-bg-primary text-text-primary">
            <div className="max-w-4xl mx-auto px-4 py-6">
                <Link href="/admin" className="text-sm text-text-secondary">← Admin</Link>
                <div className="flex items-center justify-between mt-3">
                    <h1 className="text-2xl font-display">Reported messages</h1>
                    <select className="rounded-md border border-border bg-bg-secondary px-2 py-1 text-sm" value={filter} onChange={(e) => setFilter(e.target.value as any)}>
                        <option value="open">Open</option>
                        <option value="all">All</option>
                    </select>
                </div>
                {!data ? <p className="mt-6 text-sm text-text-muted">Loading…</p>
                    : !data.success ? <p className="mt-6 text-sm text-danger">Admins only.</p>
                    : data.reports.length === 0 ? <p className="mt-6 text-sm text-text-muted">No reports.</p>
                    : (
                        <ul className="mt-4 space-y-3">
                            {data.reports.map((r) => (
                                <li key={r.id} className="rounded-lg border border-border bg-bg-secondary p-4">
                                    <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                                        <span className="rounded bg-danger/15 px-2 py-0.5 font-semibold text-danger">{reasonLabel(r.reason)}</span>
                                        <span>{new Date(r.created_at).toLocaleString()}</span>
                                        <span>· {r.email || r.user_id}</span>
                                        <span>· {r.surface}</span>
                                        <span>· {r.status}</span>
                                    </div>
                                    <p className="mt-2 whitespace-pre-wrap text-sm">{r.content}</p>
                                    {r.image_url && <a href={r.image_url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs underline">Reported photo</a>}
                                    {r.note && <p className="mt-2 text-xs text-text-secondary">Note: {r.note}</p>}
                                    <div className="mt-3 flex gap-2">
                                        {(['reviewed', 'actioned', 'dismissed'] as const).map((s) => (
                                            <button key={s} onClick={() => mark(r.id, s)} className="rounded-md border border-border px-3 py-1 text-xs capitalize hover:bg-surface">{s}</button>
                                        ))}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
            </div>
        </div>
    );
}
