import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';

/**
 * Tamper-proof admin password session.
 *
 * Token format: v1.<expiresAtSeconds>.<nonce>.<hmac>
 * The HMAC key is derived from ADMIN_SESSION_SECRET (or AUTH_SECRET as a
 * fallback) plus a hash of ADMIN_PASSWORD, so rotating either one signs
 * everyone out. If the secret or the password is missing, no token can be
 * issued or verified and admin stays locked (fail closed).
 */

export const ADMIN_SESSION_COOKIE = 'zanmi_admin_session';
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

/** Old cookie names that must never grant access again. */
export const LEGACY_ADMIN_COOKIES = ['admin_access', 'zanmi_admin_auth'];

const TOKEN_VERSION = 'v1';

function getSigningKey(): Buffer | null {
    const secret = process.env.ADMIN_SESSION_SECRET || process.env.AUTH_SECRET;
    const password = process.env.ADMIN_PASSWORD;
    if (!secret || secret.length < 16 || !password) return null;
    const passwordHash = createHash('sha256').update(password).digest('hex');
    return createHmac('sha256', secret)
        .update(`zanmi-admin-session:${TOKEN_VERSION}:${passwordHash}`)
        .digest();
}

function sign(key: Buffer, payload: string): string {
    return createHmac('sha256', key).update(payload).digest('base64url');
}

export function createAdminSessionToken(nowMs: number = Date.now()): string | null {
    const key = getSigningKey();
    if (!key) return null;
    const exp = Math.floor(nowMs / 1000) + ADMIN_SESSION_TTL_SECONDS;
    const nonce = randomBytes(16).toString('base64url');
    const payload = `${TOKEN_VERSION}.${exp}.${nonce}`;
    return `${payload}.${sign(key, payload)}`;
}

export function verifyAdminSessionToken(token: string | null | undefined, nowMs: number = Date.now()): boolean {
    if (!token || token.length > 512) return false;
    const key = getSigningKey();
    if (!key) return false;

    const parts = token.split('.');
    if (parts.length !== 4) return false;
    const [version, expStr, nonce, sig] = parts;
    if (version !== TOKEN_VERSION || !/^\d{1,12}$/.test(expStr) || !nonce || !sig) return false;

    const expected = Buffer.from(sign(key, `${version}.${expStr}.${nonce}`));
    const given = Buffer.from(sig);
    if (given.length !== expected.length) {
        timingSafeEqual(expected, expected);
        return false;
    }
    if (!timingSafeEqual(given, expected)) return false;

    const nowSec = Math.floor(nowMs / 1000);
    const exp = Number(expStr);
    return exp > nowSec && exp <= nowSec + ADMIN_SESSION_TTL_SECONDS;
}

/** True when the current request carries a valid signed admin session cookie. */
export async function hasValidAdminSession(): Promise<boolean> {
    try {
        const cookieStore = await cookies();
        return verifyAdminSessionToken(cookieStore.get(ADMIN_SESSION_COOKIE)?.value);
    } catch {
        return false;
    }
}

/**
 * Same rule as verifyAdminAuth in actions/admin.ts: a signed-in user on the
 * ADMIN_EMAILS list, or a valid signed admin session cookie. For API routes.
 */
export async function isAdminRequest(): Promise<boolean> {
    try {
        const { getAuthUser } = await import('@/lib/session');
        const { isAdminEmail } = await import('@/lib/admins');
        const user = await getAuthUser();
        if (user && isAdminEmail(user.email)) return true;
    } catch {
        // fall through to the session cookie
    }
    return hasValidAdminSession();
}
