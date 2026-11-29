/**
 * Pure parts of server error alerting: scrubbing, fingerprinting, throttling,
 * recursion guard. No I/O here so it can be unit tested.
 */

export const MAX_MESSAGE_CHARS = 1000;
export const MAX_STACK_CHARS = 4000;
export const REPEAT_WINDOW_MS = 10 * 60 * 1000;
export const GLOBAL_EMAILS_PER_HOUR = 30;

/** Known noise: logged and counted, never emailed. */
export const NOISE_PATTERNS: RegExp[] = [/Failed to find Server Action/i];
export const isNoise = (message: string) => NOISE_PATTERNS.some(r => r.test(message || ''));

const SECRET_KEY_RE = /(pass(word)?|secret|token|api[_-]?key|authorization|auth|cookie|session|signature|stripe-signature|bearer|credential|private|jwt|key)$/i;

/** Remove secrets, tokens, emails, cookies and card-like numbers from free text. */
export function scrubText(input: unknown): string {
    let s = typeof input === 'string' ? input : input == null ? '' : String(input);
    return s
        // Bearer / Basic auth
        .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, '$1 [REDACTED]')
        // key=value / key: value for sensitive keys (incl. URLs query strings, headers)
        .replace(/\b([A-Za-z_-]*(?:password|passwd|secret|token|api[_-]?key|apikey|auth|cookie|session|signature|sig|key|jwt|code))(["']?\s*[:=]\s*["']?)([^\s"'&,;}]+)/gi, '$1$2[REDACTED]')
        // Cookie headers
        .replace(/\b(cookie|set-cookie)\s*:\s*[^\n]+/gi, '$1: [REDACTED]')
        // Known secret shapes
        .replace(/\b(sk|pk|rk)_(live|test)_[A-Za-z0-9]{8,}/g, '[REDACTED_STRIPE_KEY]')
        .replace(/\bwhsec_[A-Za-z0-9]{8,}/g, '[REDACTED_WEBHOOK_SECRET]')
        .replace(/\bre_[A-Za-z0-9_]{16,}/g, '[REDACTED_RESEND_KEY]')
        .replace(/\bsk-[A-Za-z0-9_-]{16,}/g, '[REDACTED_API_KEY]')
        .replace(/\bAIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_GOOGLE_KEY]')
        .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, '[REDACTED_JWT]')
        .replace(/\b(postgres(?:ql)?|mysql|redis|mongodb(?:\+srv)?):\/\/[^\s"']+/gi, '$1://[REDACTED]')
        // Emails
        .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[EMAIL]')
        // Card-like digit runs
        .replace(/\b(?:\d[ -]?){13,19}\b/g, '[NUMBER]');
}

/** Deep-redact a context object: sensitive keys dropped, strings scrubbed, size bounded. */
export function scrubContext(value: unknown, depth = 0): unknown {
    if (depth > 4) return '[DEPTH]';
    if (value == null || typeof value === 'number' || typeof value === 'boolean') return value;
    if (typeof value === 'string') return scrubText(value).slice(0, 500);
    if (value instanceof Error) return { name: value.name, message: scrubText(value.message).slice(0, 500) };
    if (Array.isArray(value)) return value.slice(0, 20).map(v => scrubContext(v, depth + 1));
    if (typeof value === 'object') {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(value as Record<string, unknown>).slice(0, 40)) {
            if (SECRET_KEY_RE.test(k) || /email|^user_?id$|^userId$/i.test(k)) { out[k] = '[REDACTED]'; continue; }
            out[k] = scrubContext(v, depth + 1);
        }
        return out;
    }
    return String(value).slice(0, 200);
}

/** Normalize variable parts so the same bug groups together. */
export function normalizeForFingerprint(message: string): string {
    return scrubText(message.toLowerCase().replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, '<uuid>'))
        .toLowerCase()
        .replace(/\b[0-9a-f]{16,}\b/g, '<hex>')
        .replace(/https?:\/\/\S+/g, '<url>')
        .replace(/\d+/g, '<n>')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 300);
}

/** First "at ..." stack frame from app code, without line/column numbers. */
export function topFrame(stack?: string | null): string {
    if (!stack) return '';
    const line = stack.split('\n').map(l => l.trim()).find(l => l.startsWith('at ') && !l.includes('node_modules') && !l.includes('node:'));
    return (line || '').replace(/:\d+:\d+\)?$/, '').replace(/\(.*[\\/]/, '(').slice(0, 200);
}

/** djb2 hash -> 8 hex chars; stable across processes. */
export function hash(s: string): string {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(16).padStart(8, '0');
}

export function fingerprint(e: { message: string; route?: string | null; stack?: string | null; source?: string | null }): string {
    return hash([e.source || '', e.route || '', normalizeForFingerprint(e.message), topFrame(e.stack)].join('|'));
}

export const truncate = (s: string | null | undefined, n: number) => {
    const t = s || '';
    return t.length > n ? `${t.slice(0, n)}…[truncated ${t.length - n}]` : t;
};

// ── Throttle ───────────────────────────────────────────────────────────────

export type ThrottleDecision =
    | { action: 'email_first' }
    | { action: 'count' }
    | { action: 'email_summary'; repeats: number; sinceMs: number }
    | { action: 'noise' }
    | { action: 'capped' };

type FpState = { windowStart: number; repeats: number };

/**
 * First occurrence of a fingerprint -> email now. Repeats inside REPEAT_WINDOW_MS are counted.
 * When the window ends, flush() returns the summaries due; an occurrence after the window
 * also triggers the summary (repeats so far + this one) and opens a new window.
 * Every email (first or summary) counts against a global hourly cap.
 */
export class AlertThrottle {
    private fps = new Map<string, FpState>();
    private sent: number[] = [];
    constructor(
        private now: () => number = Date.now,
        private windowMs = REPEAT_WINDOW_MS,
        private perHour = GLOBAL_EMAILS_PER_HOUR,
    ) {}

    private takeBudget(): boolean {
        const t = this.now();
        this.sent = this.sent.filter(x => t - x < 3_600_000);
        if (this.sent.length >= this.perHour) return false;
        this.sent.push(t);
        return true;
    }

    record(fp: string, message: string): ThrottleDecision {
        if (isNoise(message)) return { action: 'noise' };
        const t = this.now();
        const st = this.fps.get(fp);
        if (!st) {
            this.fps.set(fp, { windowStart: t, repeats: 0 });
            return this.takeBudget() ? { action: 'email_first' } : { action: 'capped' };
        }
        if (t - st.windowStart < this.windowMs) {
            st.repeats++;
            return { action: 'count' };
        }
        // Window over: summarize what accumulated plus this one, start a new window.
        const repeats = st.repeats + 1;
        const sinceMs = t - st.windowStart;
        this.fps.set(fp, { windowStart: t, repeats: 0 });
        return this.takeBudget() ? { action: 'email_summary', repeats, sinceMs } : { action: 'capped' };
    }

    /** Summaries for windows that ended with repeats pending. Resets those fingerprints. */
    flush(): Array<{ fp: string; repeats: number; sinceMs: number }> {
        const t = this.now();
        const due: Array<{ fp: string; repeats: number; sinceMs: number }> = [];
        for (const [fp, st] of this.fps) {
            if (t - st.windowStart < this.windowMs) continue;
            if (st.repeats > 0) {
                if (!this.takeBudget()) break;
                due.push({ fp, repeats: st.repeats, sinceMs: t - st.windowStart });
            }
            this.fps.delete(fp); // idle fingerprint: next occurrence counts as new
        }
        return due;
    }

    /** Whether there are counted repeats waiting for a summary. */
    hasPending(): boolean {
        for (const st of this.fps.values()) if (st.repeats > 0) return true;
        return false;
    }
}

// ── Recursion guard ────────────────────────────────────────────────────────

/** Runs fn unless we're already inside an alert (e.g. sending the alert logged an error). */
export class ReentryGuard {
    private depth = 0;
    get active() { return this.depth > 0; }
    async run<T>(fn: () => Promise<T>): Promise<T | undefined> {
        if (this.depth > 0) return undefined;
        this.depth++;
        try { return await fn(); } catch { return undefined; } finally { this.depth--; }
    }
}

/** Console prefixes worth alerting on (hot spots). Everything else logged with console.error is left alone. */
export const CONSOLE_CAPTURE_PREFIXES = [
    '[Chat AI] Provider',
    '[Chat AI] All providers',
    '[Image AI] All engines failed',
    '[Image AI] Image generation failed',
    '[ImageCredits]',
    '[ImageJobQueue]',
    '[ImageSafety] check unavailable',
    '[ImageSafety] output scan unavailable',
    '[ImageSafety] post-swap scan',
    '[Face Swap] Companion swap failed',
    '[PhotoRefine] Unprocessable Entity',
    '[Stripe Webhook]',
    '[Stripe Webhook ',
    '[API]',
];
export const shouldCaptureConsole = (first: unknown) =>
    typeof first === 'string' && CONSOLE_CAPTURE_PREFIXES.some(p => first.startsWith(p));

export function defaultAlertEmail(envValue: string | undefined, adminEmails: string[]): string | null {
    const v = (envValue || '').trim();
    if (v) return v;
    return adminEmails.includes('knotstranded@gmail.com') ? 'knotstranded@gmail.com' : adminEmails[0] || null;
}
