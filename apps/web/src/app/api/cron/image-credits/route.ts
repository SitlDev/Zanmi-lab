import { NextResponse } from 'next/server';
import { requireCronAuth } from '@/lib/cron-auth';
import { refreshImageProviderCredits } from '@/lib/image-provider-credits';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Probes image-engine wallets (ModelsLab, fal, Gemini, Novita, RunPod, …) and
 * emails the admin when a provider is low or empty. Also runs from /admin/models
 * and from generation 402s.
 */
async function handle(request: Request) {
    const denied = requireCronAuth(request);
    if (denied) return denied;
    try {
        const snap = await refreshImageProviderCredits();
        const summary = Object.fromEntries(
            Object.entries(snap.providers).map(([k, v]) => [k, { level: v.level, label: v.label }]),
        );
        return NextResponse.json({ ok: true, probedAt: snap.probedAt, providers: summary });
    } catch (err: any) {
        console.error('[Cron ImageCredits]', err?.message || err);
        return NextResponse.json({ error: 'Credit probe failed.', details: err?.message }, { status: 500 });
    }
}

export async function GET(request: Request) {
    return handle(request);
}

export async function POST(request: Request) {
    return handle(request);
}
