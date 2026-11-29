"use client";

import React, { useEffect, useState } from 'react';
import { Save, RefreshCw, CheckCircle2 } from 'lucide-react';
import { getCompanionGuidance, saveCompanionGuidance } from '@/actions/companion-guidance';
import { DIRECTIVES_MAX, EXAMPLES_MAX } from '@/lib/companion-guidance';

/** Settings card: Directives (rules) + Example messages (tone) for the active companion. */
export function CompanionGuidanceEditor({ companionName }: { companionName?: string }) {
    const name = companionName || 'your companion';
    const [directives, setDirectives] = useState('');
    const [examples, setExamples] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle');
    const [error, setError] = useState('');

    useEffect(() => {
        getCompanionGuidance().then((g) => {
            setDirectives(g.directives);
            setExamples(g.exampleMessages);
            setLoading(false);
        });
    }, []);

    const save = async () => {
        setSaving(true);
        setStatus('idle');
        const res = await saveCompanionGuidance({ directives, exampleMessages: examples });
        setSaving(false);
        if (res.success) {
            setDirectives(res.directives ?? directives);
            setExamples(res.exampleMessages ?? examples);
            setStatus('saved');
        } else {
            setError(res.error || 'Could not save.');
            setStatus('error');
        }
    };

    const field = 'w-full rounded-md border border-border bg-bg-secondary p-3 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent-primary';

    return (
        <div className="space-y-5">
            <div>
                <h4 className="text-sm font-bold text-text-primary">Directives</h4>
                <p className="text-xs text-text-secondary mb-2">
                    Short rules for how {name} talks and behaves. One per line.
                </p>
                <textarea
                    className={field}
                    rows={5}
                    maxLength={DIRECTIVES_MAX}
                    disabled={loading}
                    value={directives}
                    onChange={(e) => setDirectives(e.target.value)}
                    placeholder={'Call me by my nickname, Ace\nText in lowercase, keep replies short\nAsk about my gym progress on weekdays'}
                />
                <div className="text-[11px] text-text-muted text-right">{directives.length}/{DIRECTIVES_MAX}</div>
            </div>

            <div>
                <h4 className="text-sm font-bold text-text-primary">Example messages</h4>
                <p className="text-xs text-text-secondary mb-2">
                    Write a few messages the way you want {name} to sound. They copy the style, not the words.
                </p>
                <textarea
                    className={field}
                    rows={6}
                    maxLength={EXAMPLES_MAX}
                    disabled={loading}
                    value={examples}
                    onChange={(e) => setExamples(e.target.value)}
                    placeholder={'omg you did NOT just say that 😂\nok but real talk, how are you actually feeling about tomorrow?'}
                />
                <div className="text-[11px] text-text-muted text-right">{examples.length}/{EXAMPLES_MAX}</div>
            </div>

            <div className="flex items-center gap-3">
                <button
                    onClick={save}
                    disabled={saving || loading}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-md bg-accent-primary text-white text-sm font-semibold disabled:opacity-50"
                >
                    {saving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
                    Save guidance
                </button>
                {status === 'saved' && (
                    <span className="text-xs font-semibold text-success flex items-center gap-1">
                        <CheckCircle2 size={14} /> Saved. Applies from the next message.
                    </span>
                )}
                {status === 'error' && <span className="text-xs text-danger">{error}</span>}
            </div>
        </div>
    );
}
