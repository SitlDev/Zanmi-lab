/**
 * Companion-initiated messages after inactivity.
 *
 * Stages are counted from the user's last message (messages.created_at, role=user):
 *   day 1, day 3, day 7. One message per stage, then silence until the user writes again.
 * Free users: day 3 and day 7. Zanmi+ (and admins/temp premium): day 1, 3 and 7. Text only.
 * Delivery: always saved into chat (messages). Email only at day 3 and 7, and only when the
 * user has not opted out (marketing_opt_out) and has notifications on (notifs_enabled).
 * Quiet hours: only send between 10:00 and 20:59 in the user's local time.
 * In-app opt-out: users.metadata.companion_outreach_enabled = false (default on).
 * Shared cooldown with the reminders job: users.metadata.last_outreach_at (no two outreaches within 20h).
 */
import { containsExplicitWording } from './explicit-intent';

export type OutreachStage = 1 | 3 | 7;
export const ALL_STAGES: OutreachStage[] = [1, 3, 7];
export const FREE_STAGES: OutreachStage[] = [3, 7];
export const EMAIL_STAGES: OutreachStage[] = [3, 7];
export const QUIET_START_HOUR = 21; // no sends from 9 PM
export const QUIET_END_HOUR = 10;   // until 10 AM
export const SHARED_COOLDOWN_HOURS = 20;

export interface OutreachState {
    /** ISO time of the user message the stages below belong to. */
    anchor?: string | null;
    /** Stages already sent for that anchor. */
    stages_sent?: number[];
}

export interface OutreachInput {
    now: Date;
    lastUserMessageAt: Date | null;
    localHour: number;
    isPlus: boolean;
    outreachEnabled: boolean;
    state?: OutreachState | null;
    lastOutreachAt?: Date | null;
}

export type OutreachDecision =
    | { send: true; stage: OutreachStage; anchor: string }
    | { send: false; reason: string };

export function isWithinSendingHours(localHour: number): boolean {
    return localHour >= QUIET_END_HOUR && localHour < QUIET_START_HOUR;
}

export function stagesFor(isPlus: boolean): OutreachStage[] {
    return isPlus ? ALL_STAGES : FREE_STAGES;
}

/** Which stage (if any) to send now. Sends only the highest due, unsent stage (no back-filling). */
export function decideOutreach(input: OutreachInput): OutreachDecision {
    if (!input.outreachEnabled) return { send: false, reason: 'user turned off companion messages' };
    if (!input.lastUserMessageAt || isNaN(input.lastUserMessageAt.getTime())) return { send: false, reason: 'no user message yet' };
    if (!isWithinSendingHours(input.localHour)) return { send: false, reason: 'quiet hours' };
    if (input.lastOutreachAt && input.now.getTime() - input.lastOutreachAt.getTime() < SHARED_COOLDOWN_HOURS * 3600000) {
        return { send: false, reason: 'recent outreach (shared cooldown)' };
    }
    const anchor = input.lastUserMessageAt.toISOString();
    const sameAnchor = input.state?.anchor && new Date(input.state.anchor).getTime() === input.lastUserMessageAt.getTime();
    const sent = new Set(sameAnchor ? (input.state?.stages_sent || []) : []);
    const daysAway = (input.now.getTime() - input.lastUserMessageAt.getTime()) / 86400000;
    const allowed = stagesFor(input.isPlus);
    const due = allowed.filter(s => daysAway >= s);
    if (due.length === 0) return { send: false, reason: 'not away long enough' };
    const highest = due[due.length - 1];
    if (sent.has(highest)) return { send: false, reason: highest === 7 ? 'all stages sent; waiting for user' : 'stage already sent' };
    // Skip lower stages that were missed; never send a lower stage after a higher one.
    if ([...sent].some(s => s > highest)) return { send: false, reason: 'higher stage already sent' };
    return { send: true, stage: highest, anchor };
}

/**
 * users.metadata is not always a plain object in production: older writes double-encoded it
 * (a jsonb string holding JSON), and `string || object` concatenation turned some rows into
 * arrays. Read it the same way telemetry/relationship do: parse strings, merge array items.
 */
export function normalizeUserMetadata(raw: unknown, depth = 0): Record<string, any> {
    if (raw == null || depth > 5) return {};
    if (typeof raw === 'string') {
        try { return normalizeUserMetadata(JSON.parse(raw), depth + 1); } catch { return {}; }
    }
    if (Array.isArray(raw)) {
        const merged: Record<string, any> = {};
        for (const item of raw) Object.assign(merged, normalizeUserMetadata(item, depth + 1));
        return merged;
    }
    if (typeof raw === 'object') {
        const out: Record<string, any> = { ...(raw as Record<string, any>) };
        // companion_outreach itself was written double-encoded by the first version of the claim.
        if (typeof out.companion_outreach === 'string') {
            try { out.companion_outreach = JSON.parse(out.companion_outreach); } catch { out.companion_outreach = null; }
        }
        return out;
    }
    return {};
}

export function nextOutreachState(prev: OutreachState | null | undefined, anchor: string, stage: OutreachStage): OutreachState {
    const same = prev?.anchor === anchor;
    const stages = new Set<number>(same ? prev?.stages_sent || [] : []);
    stages.add(stage);
    return { anchor, stages_sent: [...stages].sort((a, b) => a - b) };
}

export function shouldEmail(stage: OutreachStage, opts: { marketingOptOut?: boolean | null; notifsEnabled?: boolean | null; hasEmail: boolean }): boolean {
    return EMAIL_STAGES.includes(stage) && opts.hasEmail && opts.marketingOptOut !== true && opts.notifsEnabled !== false;
}

/** Plus = soulmate plan, admin, or temp premium. Mirrors the chat routing check. */
export function isPlusPlan(planId: string | null | undefined): boolean {
    return planId === 'soulmate';
}

/** Text safety for a generated outreach message: never explicit, no media tags. */
export function isSafeOutreachText(text: string | null | undefined): boolean {
    const t = (text || '').trim();
    if (!t || t.length > 1500) return false;
    if (/\[\s*(IMAGE|VIDEO|SET_|EXPLICIT)/i.test(t)) return false;
    return !containsExplicitWording(t);
}

export function stageSituation(stage: OutreachStage): string {
    if (stage === 1) return "hasn't messaged you since yesterday";
    if (stage === 3) return "hasn't messaged you for about 3 days";
    return "hasn't messaged you for about a week";
}

// ─── Run summary (one log line per cron run; counts only, no IDs / emails / text) ───

/** Short, fixed key for a skip reason so the summary never carries free text. */
export function outreachReasonKey(reason: string | null | undefined): string {
    const r = (reason || '').toLowerCase();
    if (r.includes('turned off')) return 'opted_out';
    if (r.includes('no user message')) return 'no_message';
    if (r.includes('quiet hours')) return 'quiet_hours';
    if (r.includes('cooldown')) return 'cooldown';
    if (r.includes('not away')) return 'not_away';
    if (r.includes('all stages sent')) return 'all_sent';
    if (r.includes('higher stage')) return 'higher_stage_sent';
    if (r.includes('stage already sent')) return 'stage_sent';
    return 'dispatch_failed';
}

export interface OutreachRunSummary {
    dryRun: boolean;
    scanned: number;
    dispatched: number;
    emails: number;
    skipped: number;
    /** Candidates not checked because the per-run send cap was hit. */
    notChecked: number;
    byReason: Record<string, number>;
    byStage: Record<string, number>;
    ms: number;
}

export function summarizeOutreachRun(input: {
    dryRun: boolean;
    scanned: number;
    dispatched: Array<{ stage?: number; emailSent?: boolean; email?: boolean }>;
    skipped: Array<{ reason?: string | null }>;
    ms: number;
}): OutreachRunSummary {
    const byReason: Record<string, number> = {};
    for (const s of input.skipped) {
        const k = outreachReasonKey(s.reason);
        byReason[k] = (byReason[k] || 0) + 1;
    }
    const byStage: Record<string, number> = {};
    let emails = 0;
    for (const d of input.dispatched) {
        if (d.stage != null) byStage[String(d.stage)] = (byStage[String(d.stage)] || 0) + 1;
        if (d.emailSent === true || (input.dryRun && d.email === true)) emails++;
    }
    const checked = input.dispatched.length + input.skipped.length;
    return {
        dryRun: input.dryRun,
        scanned: input.scanned,
        dispatched: input.dispatched.length,
        emails,
        skipped: input.skipped.length,
        notChecked: Math.max(0, input.scanned - checked),
        byReason,
        byStage,
        ms: Math.max(0, Math.round(input.ms)),
    };
}

function formatCounts(counts: Record<string, number>): string {
    const keys = Object.keys(counts).sort((a, b) => (Number(a) - Number(b)) || a.localeCompare(b));
    return '{' + keys.map(k => `${k}:${counts[k]}`).join(',') + '}';
}

/** e.g. `[Outreach] run done dryRun=false scanned=12 dispatched=3 emails=1 skipped=9 notChecked=0 byReason={...} byStage={...} ms=840` */
export function formatOutreachSummary(s: OutreachRunSummary): string {
    return `[Outreach] run done dryRun=${s.dryRun} scanned=${s.scanned} dispatched=${s.dispatched} emails=${s.emails} ` +
        `skipped=${s.skipped} notChecked=${s.notChecked} byReason=${formatCounts(s.byReason)} byStage=${formatCounts(s.byStage)} ms=${s.ms}`;
}
