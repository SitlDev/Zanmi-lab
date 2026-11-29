import 'server-only';
// Internal (non-action) weekly drip logic. NOT a "use server" module, so nothing here is
// callable from the client. Callers must authenticate first:
//   - admin UI: actions/admin.ts wraps these behind requireAdminAuth()
//   - scheduler: app/api/cron/weekly-brochure wraps these behind requireCronAuth()
import { sql } from '@/lib/db';
import { readSystemSetting } from '@/lib/system-settings';
import type { WeeklyDripConfig } from '@/actions/admin';

const CONFIG_KEY = 'weekly_drip_campaign_config';

function defaultConfig(): WeeklyDripConfig {
    return {
        enabled: true,
        currentWeek: 1,
        targetCohort: 'free',
        lastRunAt: null,
        nextRunAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        totalSentCount: 0,
        senderAddress: 'hello@zanmi.app',
    };
}

export async function loadWeeklyDripConfig(): Promise<WeeklyDripConfig> {
    const base = defaultConfig();
    try {
        let val = await readSystemSetting(CONFIG_KEY, base);
        if (typeof val === 'string') {
            try { val = JSON.parse(val); } catch { val = {}; }
        }
        return { ...base, ...(val || {}) };
    } catch {
        return base;
    }
}

async function persistWeeklyDripConfig(updates: Partial<WeeklyDripConfig>) {
    const current = await loadWeeklyDripConfig();
    const next = { ...current, ...updates };
    await sql`CREATE TABLE IF NOT EXISTS system_settings (key VARCHAR PRIMARY KEY, value JSONB NOT NULL)`;
    await sql`
        INSERT INTO system_settings (key, value)
        VALUES (${CONFIG_KEY}, ${JSON.stringify(next)})
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
    `;
}

async function ensureProgressTable() {
    await sql`
        CREATE TABLE IF NOT EXISTS user_drip_progress (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL UNIQUE,
            user_email TEXT NOT NULL,
            user_name TEXT,
            current_step INTEGER DEFAULT 1,
            status TEXT DEFAULT 'active',
            last_sent_at TIMESTAMPTZ,
            next_due_at TIMESTAMPTZ DEFAULT NOW(),
            sent_steps JSONB DEFAULT '[]'::jsonb,
            completed_at TIMESTAMPTZ,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW()
        );
    `.catch(console.error);
}

export interface WeeklyDripRunOptions {
    /** Send this brochure week to everyone instead of each user's own next step (admin "send week N"). */
    weekOverride?: number;
    /** Count who would be emailed; no emails, no inserts, no config writes. */
    dryRun?: boolean;
    /** Skip users whose next_due_at is still in the future (scheduler runs). */
    onlyDue?: boolean;
}

export async function runWeeklyDripDispatch(opts: WeeklyDripRunOptions = {}) {
    const { weekOverride, dryRun = false, onlyDue = false } = opts;
    try {
        if (!dryRun) await ensureProgressTable();

        const config = await loadWeeklyDripConfig();
        const cohort = config.targetCohort || 'free';

        let condition = sql`1=1`;
        if (cohort === 'free') {
            condition = sql`(plan_id IS NULL OR plan_id = 'signal') AND is_admin = false`;
        }

        const users = await sql`
            SELECT id, email, name
            FROM users
            WHERE ${condition} AND email IS NOT NULL AND email != ''
              AND COALESCE(marketing_opt_out, FALSE) = FALSE
        `;

        if (!users || users.length === 0) {
            return { success: true, dryRun, targeted: 0, count: 0, failCount: 0, completedNowCount: 0, message: 'No target users found for drip campaign.' };
        }

        // Existing progress rows, keyed by user id (one query instead of one per user).
        let progressByUser = new Map<string, any>();
        try {
            const rows = await sql`SELECT * FROM user_drip_progress`;
            progressByUser = new Map(rows.map((r: any) => [r.user_id, r]));
        } catch (e) {
            if (!dryRun) throw e; // table missing is fine for a dry run
        }

        const now = Date.now();
        let skippedCompleted = 0;
        let skippedNotDue = 0;
        const wouldSendByStep: Record<number, number> = {};

        const { getBrochureByWeekIndex } = await import('@/lib/emails/ad-brochures-email');
        const { sendEmail } = await import('@/lib/email');

        let sentCount = 0;
        let failCount = 0;
        let completedNowCount = 0;

        for (const u of users) {
            try {
                let progress = progressByUser.get(u.id);

                if (progress && progress.status === 'completed') { skippedCompleted++; continue; }
                if (onlyDue && progress?.next_due_at && new Date(progress.next_due_at).getTime() > now) { skippedNotDue++; continue; }

                const stepToRun = weekOverride || progress?.current_step || 1;

                if (dryRun) {
                    wouldSendByStep[stepToRun] = (wouldSendByStep[stepToRun] || 0) + 1;
                    continue;
                }

                if (!progress) {
                    const newId = `DRIP-${u.id.slice(0, 8)}-${Date.now()}`;
                    await sql`
                        INSERT INTO user_drip_progress (id, user_id, user_email, user_name, current_step, status)
                        VALUES (${newId}, ${u.id}, ${u.email}, ${u.name || 'User'}, 1, 'active')
                        ON CONFLICT (user_id) DO NOTHING
                    `;
                    const pRows = await sql`SELECT * FROM user_drip_progress WHERE user_id = ${u.id} LIMIT 1`;
                    progress = pRows[0];
                }

                const brochure = getBrochureByWeekIndex(stepToRun, { email: u.email, name: u.name || undefined });

                const res = await sendEmail({
                    from: `Zanmi+ <${config.senderAddress || 'hello@zanmi.app'}>`,
                    to: u.email,
                    subject: brochure.subject,
                    html: brochure.html,
                    isGroup: true,
                    category: 'marketing',
                    footerReason: 'You’re receiving this because you have a free Zanmi account and are subscribed to Zanmi+ news and offers.',
                });

                if (res && res.success) {
                    sentCount++;
                    const existingSteps = Array.isArray(progress?.sent_steps) ? progress.sent_steps : [];
                    const updatedSteps = Array.from(new Set([...existingSteps, stepToRun]));
                    const isNowComplete = stepToRun >= 5 || updatedSteps.length >= 5;
                    const nextStep = isNowComplete ? 5 : stepToRun + 1;
                    const newStatus = isNowComplete ? 'completed' : 'active';
                    if (isNowComplete) completedNowCount++;

                    await sql`
                        UPDATE user_drip_progress
                        SET current_step = ${nextStep},
                            status = ${newStatus},
                            sent_steps = ${JSON.stringify(updatedSteps)},
                            last_sent_at = NOW(),
                            next_due_at = ${isNowComplete ? null : sql`NOW() + INTERVAL '7 days'`},
                            completed_at = ${isNowComplete ? sql`NOW()` : null},
                            updated_at = NOW()
                        WHERE user_id = ${u.id}
                    `;
                } else {
                    failCount++;
                }
            } catch {
                failCount++;
            }
        }

        if (dryRun) {
            const wouldSend = Object.values(wouldSendByStep).reduce((a, b) => a + b, 0);
            return {
                success: true,
                dryRun: true,
                enabled: config.enabled !== false,
                targeted: users.length,
                wouldSend,
                wouldSendByStep,
                skippedCompleted,
                skippedNotDue,
                message: `Dry run: would email ${wouldSend} of ${users.length} targeted user(s). Nothing was sent.`,
            };
        }

        const finishedAt = new Date();
        await persistWeeklyDripConfig({
            lastRunAt: finishedAt.toISOString(),
            nextRunAt: new Date(finishedAt.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
            totalSentCount: (config.totalSentCount || 0) + sentCount,
        });

        return {
            success: true,
            targeted: users.length,
            count: sentCount,
            failCount,
            completedNowCount,
            skippedCompleted,
            skippedNotDue,
            message: `Dispatched weekly drip email to ${sentCount} user(s). ${completedNowCount} user(s) completed all 5 emails! (${failCount} failures).`,
        };
    } catch (err: any) {
        console.error('[Weekly Drip Dispatch Error]:', err);
        return { success: false, error: err.message || 'Failed to dispatch weekly drip' };
    }
}
