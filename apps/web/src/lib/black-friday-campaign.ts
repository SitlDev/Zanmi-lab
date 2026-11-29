/**
 * Black Friday 2026 email campaign helpers.
 * Pure audience/template/send-loop logic is here so it can be tested without a database or Resend.
 * The admin API (`/api/admin/black-friday`) is the only caller; there is no cron.
 */

import { isAdminEmail } from '@/lib/admins';
import { isValidEmail, maskEmail, sampleMasked, SEND_DELAY_MS } from '@/lib/broadcast';
import { isFreePlan } from '@/lib/upgrade';
import {
    FREE_USERS_HTML, FREE_USERS_TEXT,
    PAID_REFERRAL_HTML, PAID_REFERRAL_TEXT,
} from '@/lib/emails/black-friday-2026/templates';

export const BF_FROM = 'Zanmi <engage@zanmi.app>';
export const BF_IMAGE_URL = 'https://zanmi.app/images/bf-couple-lake.jpg';
export const BF_UNSUBSCRIBE_PLACEHOLDER = '{{UNSUBSCRIBE_URL}}';
export const BF_SETTINGS_UNSUBSCRIBE = 'https://zanmi.app/settings';
/** Stop a live send after this many failures in a row so a broken provider does not keep going. */
export const BF_STOP_AFTER_CONSECUTIVE_ERRORS = 3;

export type BlackFridayAudience = 'free' | 'paid';
export type BlackFridayMode = 'dry_run' | 'test' | 'send';

export interface BlackFridayCampaign {
    id: string;
    audience: BlackFridayAudience;
    subject: string;
    html: string;
    text: string;
}

export const BF_CAMPAIGNS: Record<BlackFridayAudience, BlackFridayCampaign> = {
    free: {
        id: 'bf-2026-free',
        audience: 'free',
        subject: 'Black Friday: Zanmi+ annual is $89.10 (26% off)',
        html: FREE_USERS_HTML,
        text: textBody(FREE_USERS_TEXT),
    },
    paid: {
        id: 'bf-2026-paid',
        audience: 'paid',
        subject: 'Every friend who subscribes earns you a free month',
        html: PAID_REFERRAL_HTML,
        text: textBody(PAID_REFERRAL_TEXT),
    },
};

/** Drop the Subject / Alternates / Preview header lines stored at the top of the .txt files. */
export function textBody(raw: string): string {
    const lines = raw.split(/\r?\n/);
    let i = 0;
    while (i < lines.length && (lines[i].startsWith('Subject:') || lines[i].startsWith('Alternates:') || lines[i].startsWith('Preview:') || lines[i].trim() === '')) {
        i++;
    }
    return lines.slice(i).join('\n').trim() + '\n';
}

export function parseAudience(raw: unknown): BlackFridayAudience | null {
    return raw === 'free' || raw === 'paid' ? raw : null;
}

export interface AudienceRow {
    email?: string | null;
    plan_id?: string | null;
    is_admin?: boolean | null;
    marketing_opt_out?: boolean | null;
}

export function inBlackFridayAudience(row: AudienceRow, audience: BlackFridayAudience): boolean {
    if (row.is_admin) return false;
    if (row.marketing_opt_out) return false;
    if (!isValidEmail(row.email)) return false;
    if (isAdminEmail(row.email)) return false;
    const free = isFreePlan(row.plan_id);
    return audience === 'free' ? free : !free;
}

/** Valid, unique, lowercased addresses for one audience. Admins and opted-out users are excluded. */
export function selectBlackFridayRecipients(rows: AudienceRow[], audience: BlackFridayAudience): string[] {
    const out = new Set<string>();
    for (const row of rows) {
        if (!inBlackFridayAudience(row, audience)) continue;
        out.add(row.email!.trim().toLowerCase());
    }
    return [...out].sort();
}

export function fillUnsubscribe(template: string, unsubscribeUrl: string): string {
    return template.split(BF_UNSUBSCRIBE_PLACEHOLDER).join(unsubscribeUrl);
}

export function subjectForMode(subject: string, mode: BlackFridayMode): string {
    if (mode === 'test' && !subject.startsWith('[TEST] ')) return `[TEST] ${subject}`;
    return subject;
}

export interface CampaignSendDeps {
    claim(email: string): Promise<boolean>;
    markSent(email: string): Promise<void>;
    release(email: string, error: string): Promise<void>;
    send(email: string): Promise<{ ok: boolean; skipped?: boolean; error?: string }>;
    sleep(ms: number): Promise<void>;
}

export interface CampaignSendResult {
    sent: number;
    failed: number;
    skipped: number;
    remaining: number;
    stoppedEarly: boolean;
    errors: string[];
}

export async function sendBlackFridayBatch(
    recipients: string[],
    deps: CampaignSendDeps,
    opts: { delayMs?: number; stopAfterConsecutiveErrors?: number; alreadyAttempted?: boolean } = {},
): Promise<CampaignSendResult> {
    const delayMs = opts.delayMs ?? SEND_DELAY_MS;
    const stopAfter = opts.stopAfterConsecutiveErrors ?? BF_STOP_AFTER_CONSECUTIVE_ERRORS;
    const res: CampaignSendResult = { sent: 0, failed: 0, skipped: 0, remaining: 0, stoppedEarly: false, errors: [] };
    let consecutiveFails = 0;
    let sentOrFailed = 0;
    for (let i = 0; i < recipients.length; i++) {
        const email = recipients[i];
        if (!(await deps.claim(email))) { res.skipped++; continue; }
        if (sentOrFailed > 0 && delayMs > 0) await deps.sleep(delayMs);
        try {
            const r = await deps.send(email);
            if (r.ok) {
                await deps.markSent(email);
                res.sent++;
                consecutiveFails = 0;
                sentOrFailed++;
            } else if (r.skipped) {
                await deps.markSent(email);
                res.skipped++;
                consecutiveFails = 0;
            } else {
                await deps.release(email, r.error || 'send failed');
                res.failed++;
                sentOrFailed++;
                consecutiveFails++;
                if (res.errors.length < 5) res.errors.push(r.error || 'send failed');
            }
        } catch (e: any) {
            await deps.release(email, e?.message || 'exception');
            res.failed++;
            sentOrFailed++;
            consecutiveFails++;
            if (res.errors.length < 5) res.errors.push(e?.message || 'exception');
        }
        if (consecutiveFails >= stopAfter) {
            res.stoppedEarly = true;
            res.remaining = recipients.length - (i + 1);
            break;
        }
    }
    return res;
}

export interface DryRunResult {
    mode: 'dry_run';
    campaignId: string;
    audience: BlackFridayAudience;
    from: string;
    subject: string;
    eligible: number;
    alreadySent: number;
    remaining: number;
    samples: string[];
}

export function buildDryRun(campaign: BlackFridayCampaign, recipients: string[], alreadySent: number): DryRunResult {
    const remaining = Math.max(0, recipients.length - alreadySent);
    return {
        mode: 'dry_run',
        campaignId: campaign.id,
        audience: campaign.audience,
        from: BF_FROM,
        subject: campaign.subject,
        eligible: recipients.length,
        alreadySent,
        remaining,
        samples: sampleMasked(recipients),
    };
}

export { maskEmail, sampleMasked, isValidEmail, SEND_DELAY_MS };
