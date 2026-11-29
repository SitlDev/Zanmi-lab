import { NextResponse } from 'next/server';
import { requireCronAuth } from '@/lib/cron-auth';
import { loadWeeklyDripConfig, runWeeklyDripDispatch } from '@/lib/weekly-drip';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

// Scheduler entry point for the weekly brochure drip.
// Uses the internal (non-server-action) drip functions, so it no longer depends on an admin
// browser session. ?dryRun=true returns counts only: no emails, no DB writes.
// Scheduled runs only email users whose next_due_at has passed.
export async function GET(req: Request) {
    const denied = requireCronAuth(req);
    if (denied) return denied;

    try {
        const dryRun = new URL(req.url).searchParams.get('dryRun') === 'true';

        const config = await loadWeeklyDripConfig();
        if (config.enabled === false && !dryRun) {
            return NextResponse.json({ message: 'Weekly drip campaign is currently disabled in Admin.' });
        }

        const result = await runWeeklyDripDispatch({ dryRun, onlyDue: true });
        return NextResponse.json(result, { status: result.success ? 200 : 500 });
    } catch (e: any) {
        console.error('[Weekly Brochure Cron Exception]:', e);
        return NextResponse.json({ error: e?.message || 'Server error' }, { status: 500 });
    }
}
