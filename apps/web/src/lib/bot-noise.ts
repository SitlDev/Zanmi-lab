/**
 * Bot / scanner noise: requests no real Zanmi client ever sends.
 * Pure helpers (no I/O) so middleware, instrumentation and NextAuth's logger can
 * share them and they can be unit tested. Matches are deliberately narrow:
 * anything that could be a real error is left alone.
 */

export const BOT_NOISE_TAG = '[BotNoise]';

/**
 * Real Server Action ids are hex hashes generated at build time
 * (42 lowercase hex chars on Next 15/16, 40 on older builds). Scanners send
 * made-up values like "cachefn", "x" or "1".
 */
const REAL_ACTION_ID_RE = /^[0-9a-f]{40,64}$/i;

export function isBogusServerActionId(actionId: string | null | undefined): boolean {
    if (actionId == null) return false;          // header absent: not an action request
    return !REAL_ACTION_ID_RE.test(actionId.trim());
}

/**
 * Middleware check: a POST carrying a `next-action` header whose value can't be
 * a real action id. Returns true when the request should get a 404 instead of
 * reaching Next's action handler (which 500s on it).
 */
export function isBogusServerActionRequest(method: string, headers: { get(name: string): string | null }): boolean {
    if (method.toUpperCase() !== 'POST') return false;
    return isBogusServerActionId(headers.get('next-action'));
}

/**
 * Errors from the request error hook that are bot noise, not app bugs:
 * - "Failed to find Server Action" (unknown action id: scanners or a stale tab
 *   after a deploy; already treated as noise by error-alerts).
 * - Next's "Expected RSC response, got text/plain" invariant, but only when the
 *   request was a Server Action call (it is the follow-on of the unknown action).
 */
export function isBotNoiseRequestError(message: string, opts: { hasActionHeader?: boolean } = {}): boolean {
    const m = message || '';
    if (/Failed to find Server Action/i.test(m)) return true;
    if (opts.hasActionHeader && /Invariant: Expected RSC response, got text\/plain/i.test(m)) return true;
    return false;
}

/**
 * NextAuth errors only reachable by hand-crafted URLs: the callback route hit with
 * no/unknown provider, or an /api/auth/<unknown-action> path. Real Google and
 * email/password logins never produce these types.
 */
const NEXTAUTH_BOT_NOISE_TYPES = new Set(['InvalidProvider', 'UnknownAction']);

export function isNextAuthBotNoise(err: unknown): boolean {
    const type = (err as any)?.type ?? (err as any)?.name;
    return typeof type === 'string' && NEXTAUTH_BOT_NOISE_TYPES.has(type);
}

export function headerValue(headers: Record<string, string | string[] | undefined> | undefined, name: string): string | undefined {
    if (!headers) return undefined;
    const v = headers[name] ?? headers[name.toLowerCase()];
    return Array.isArray(v) ? v[0] : v;
}
