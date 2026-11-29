// One-off admin broadcast (apology email). Pure helpers + a dependency-injected sender so the
// recipient selection and per-campaign dedupe are unit-testable without a DB or Resend.

export const APOLOGY_CAMPAIGN = {
    id: 'apology-slow-chats-2026-10',
    subject: 'Sorry about the slow chats',
    body: `Hi there,

Over the past couple of days, some of you may have noticed that chat with your Zanmi companion was slow or wasn't responding. That was caused by an issue on our servers, and it's now resolved.

We're always working to make Zanmi better and better. Every now and then we may run into a hiccup, but rest assured, when that happens we're working to get everything back up and running as quickly as possible.

Thank you so much for your patience, and for being part of Zanmi.

The Zanmi Team

KnotStranded LLC, 2108 N St, Ste N, Sacramento, CA 95816`,
    footerReason: 'You’re receiving this because you used Zanmi in the last couple of days.',
} as const;

/** Active window: last_seen_at or a user-sent chat message within this many hours. */
export const ACTIVE_WINDOW_HOURS = 48;
/** Resend's default limit is 2 requests/second; 600ms between sends stays under it. */
export const SEND_DELAY_MS = 600;
/** Per HTTP request, so one call stays well inside the route's maxDuration; the page loops. */
export const SENDS_PER_REQUEST = 150;

const EMAIL_RE = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[A-Za-z]{2,}$/;

export function isValidEmail(email: unknown): email is string {
    return typeof email === 'string' && email.length <= 254 && EMAIL_RE.test(email.trim());
}

export interface CandidateRow {
    email: string | null;
    optedOut?: boolean | null;
}

/** Valid, not opted out, lowercased and de-duplicated (one email per address even with several accounts). */
export function selectRecipients(rows: CandidateRow[]): string[] {
    const optedOut = new Set<string>();
    for (const r of rows) if (r.optedOut && typeof r.email === 'string') optedOut.add(r.email.trim().toLowerCase());
    const out = new Set<string>();
    for (const r of rows) {
        if (!isValidEmail(r.email)) continue;
        const e = r.email.trim().toLowerCase();
        if (optedOut.has(e)) continue;
        out.add(e);
    }
    return [...out].sort();
}

export function maskEmail(email: string): string {
    const [user, domain] = email.split('@');
    if (!user || !domain) return '***';
    return `${user[0]}***@${domain}`;
}

export function sampleMasked(recipients: string[], n = 3): string[] {
    return recipients.slice(0, n).map(maskEmail);
}

function escapeHtml(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Plain, readable HTML version of the exact body text. */
export function renderBodyHtml(body: string): string {
    const paras = body.split(/\n{2,}/).map(p => `<p style="margin:0 0 16px 0;">${escapeHtml(p).replace(/\n/g, '<br />')}</p>`).join('\n');
    return `<!DOCTYPE html><html><head><meta charset="utf-8" /></head><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:15px;line-height:1.6;color:#222;padding:16px;">
<div style="max-width:560px;margin:0 auto;">
${paras}
</div>
</body></html>`;
}

export interface SendDeps {
    /** Atomically claim (campaign, email). Returns false if it was already claimed/sent. */
    claim(email: string): Promise<boolean>;
    markSent(email: string): Promise<void>;
    /** Release a failed claim so a later run can retry it. */
    release(email: string, error: string): Promise<void>;
    send(email: string): Promise<{ ok: boolean; skipped?: boolean; error?: string }>;
    sleep(ms: number): Promise<void>;
}

export interface SendResult {
    sent: number;
    failed: number;
    skipped: number;   // already sent for this campaign, or opted out at send time
    remaining: number; // not attempted in this call (hit the per-request cap)
    errors: string[];
}

export async function sendCampaign(
    recipients: string[],
    deps: SendDeps,
    opts: { limit?: number; delayMs?: number } = {},
): Promise<SendResult> {
    const limit = opts.limit ?? SENDS_PER_REQUEST;
    const delayMs = opts.delayMs ?? SEND_DELAY_MS;
    const res: SendResult = { sent: 0, failed: 0, skipped: 0, remaining: 0, errors: [] };
    let attempted = 0;
    for (let i = 0; i < recipients.length; i++) {
        const email = recipients[i];
        if (attempted >= limit) { res.remaining = recipients.length - i; break; }
        if (!(await deps.claim(email))) { res.skipped++; continue; }
        if (attempted > 0 && delayMs > 0) await deps.sleep(delayMs);
        attempted++;
        try {
            const r = await deps.send(email);
            if (r.ok) { await deps.markSent(email); res.sent++; }
            else if (r.skipped) { await deps.markSent(email); res.skipped++; }
            else { await deps.release(email, r.error || 'send failed'); res.failed++; if (res.errors.length < 5) res.errors.push(r.error || 'send failed'); }
        } catch (e: any) {
            await deps.release(email, e?.message || 'exception');
            res.failed++;
            if (res.errors.length < 5) res.errors.push(e?.message || 'exception');
        }
    }
    return res;
}
