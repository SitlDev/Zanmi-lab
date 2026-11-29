/**
 * Server error capture: persist to error_events and email the admin (throttled).
 * Never throws, never recurses (an error while alerting is swallowed).
 */
import {
    AlertThrottle, ReentryGuard, MAX_MESSAGE_CHARS, MAX_STACK_CHARS, REPEAT_WINDOW_MS,
    defaultAlertEmail, fingerprint, isNoise, scrubContext, scrubText, truncate,
} from './core';

export type CapturedError = {
    source: string;              // 'request' | 'console' | 'unhandledRejection' | 'uncaughtException' | ...
    message: string;
    stack?: string | null;
    route?: string | null;
    context?: Record<string, unknown>;
};

const g = globalThis as any;
const state: { throttle: AlertThrottle; guard: ReentryGuard; timer: any; tableReady: boolean; last: Map<string, CapturedError> } =
    g.__zanmiErrorAlerts ||= { throttle: new AlertThrottle(), guard: new ReentryGuard(), timer: null, tableReady: false, last: new Map() };

/** Original console.error, so our own logging never re-enters capture. */
const rawError: (...a: any[]) => void = g.__zanmiRawConsoleError || console.error.bind(console);

export function alertsEnabled() {
    return process.env.ERROR_ALERTS_DISABLED !== 'true' && process.env.NODE_ENV !== 'test';
}

async function ensureTable(sql: any) {
    if (state.tableReady) return;
    await sql`
        CREATE TABLE IF NOT EXISTS error_events (
            id BIGSERIAL PRIMARY KEY,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            fingerprint TEXT NOT NULL,
            source TEXT,
            route TEXT,
            message TEXT NOT NULL,
            stack TEXT,
            context JSONB,
            emailed BOOLEAN NOT NULL DEFAULT FALSE
        )`;
    await sql`CREATE INDEX IF NOT EXISTS error_events_created_idx ON error_events (created_at DESC)`;
    await sql`CREATE INDEX IF NOT EXISTS error_events_fp_idx ON error_events (fingerprint, created_at DESC)`;
    state.tableReady = true;
}

function escapeHtml(s: string) {
    return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
}

async function sendAlert(subject: string, e: CapturedError, fp: string, extra = '') {
    const to = defaultAlertEmail(process.env.ADMIN_ALERT_EMAIL, (await import('@/lib/admins')).ADMIN_EMAILS);
    if (!to) return;
    const { sendEmail } = await import('@/lib/email');
    const site = process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app';
    const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="font-family:system-ui,sans-serif;font-size:14px;color:#111">
<p><b>${escapeHtml(subject)}</b></p>
${extra ? `<p>${escapeHtml(extra)}</p>` : ''}
<p>Source: ${escapeHtml(e.source)}<br>Route: ${escapeHtml(e.route || '-')}<br>Fingerprint: ${fp}</p>
<pre style="white-space:pre-wrap;background:#f5f5f5;padding:8px">${escapeHtml(e.message)}</pre>
${e.stack ? `<pre style="white-space:pre-wrap;font-size:12px;color:#555">${escapeHtml(e.stack.slice(0, 1500))}</pre>` : ''}
<p><a href="${site}/admin/errors">Open /admin/errors</a></p></body></html>`;
    await sendEmail({ to, subject, html, skipAdminBcc: true, skipTranslation: true });
}

function scheduleFlush() {
    if (state.timer) return;
    state.timer = setTimeout(async () => {
        state.timer = null;
        await state.guard.run(async () => {
            for (const s of state.throttle.flush()) {
                const e = state.last.get(s.fp);
                if (!e) continue;
                await sendAlert(`[Zanmi error x${s.repeats}] ${e.message.slice(0, 80)}`, e, s.fp,
                    `${s.repeats} more occurrence(s) in the last ${Math.round(s.sinceMs / 60000)} min.`).catch(() => {});
            }
        });
        if (state.throttle.hasPending()) scheduleFlush();
    }, REPEAT_WINDOW_MS + 1000);
    state.timer?.unref?.();
}

/** Capture one server error. Fire-and-forget safe: never throws. */
export async function captureError(input: CapturedError): Promise<void> {
    if (state.guard.active || !alertsEnabled()) return;
    await state.guard.run(async () => {
        const e: CapturedError = {
            source: input.source,
            route: input.route ? scrubText(input.route).slice(0, 300) : null,
            message: truncate(scrubText(input.message || 'Unknown error'), MAX_MESSAGE_CHARS),
            stack: input.stack ? truncate(scrubText(input.stack), MAX_STACK_CHARS) : null,
            context: input.context ? (scrubContext(input.context) as Record<string, unknown>) : undefined,
        };
        const fp = fingerprint(e);
        state.last.set(fp, e);
        if (state.last.size > 500) state.last.delete(state.last.keys().next().value as string);
        const decision = state.throttle.record(fp, e.message);
        const willEmail = decision.action === 'email_first' || decision.action === 'email_summary';

        try {
            const { sql } = await import('@/lib/db');
            await ensureTable(sql);
            await sql`INSERT INTO error_events (fingerprint, source, route, message, stack, context, emailed)
                VALUES (${fp}, ${e.source}, ${e.route}, ${e.message}, ${e.stack ?? null}, ${e.context ? sql.json(e.context as any) : null}, ${willEmail})`;
        } catch (dbErr: any) {
            rawError('[ErrorAlerts] persist failed:', scrubText(dbErr?.message || String(dbErr)));
        }

        try {
            if (decision.action === 'email_first') {
                await sendAlert(`[Zanmi error] ${e.message.slice(0, 90)}`, e, fp);
            } else if (decision.action === 'email_summary') {
                await sendAlert(`[Zanmi error x${decision.repeats}] ${e.message.slice(0, 80)}`, e, fp,
                    `${decision.repeats} occurrence(s) in the last ${Math.round(decision.sinceMs / 60000)} min.`);
            } else if (decision.action === 'count') {
                scheduleFlush();
            }
        } catch (mailErr: any) {
            rawError('[ErrorAlerts] email failed:', scrubText(mailErr?.message || String(mailErr)));
        }
    });
}

export function errorFrom(err: unknown): { message: string; stack?: string } {
    if (err instanceof Error) return { message: `${err.name}: ${err.message}`, stack: err.stack };
    return { message: typeof err === 'string' ? err : (() => { try { return JSON.stringify(err); } catch { return String(err); } })() };
}

export { isNoise };
