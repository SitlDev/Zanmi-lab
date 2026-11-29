// Signed, per-recipient unsubscribe tokens (no login required) + opt-out helpers.
// Token = base64url(lowercased email) + "." + base64url(HMAC-SHA256(key, "zanmi-unsub:v1:" + email)).
// Key: UNSUBSCRIBE_SECRET, falling back to AUTH_SECRET / NEXTAUTH_SECRET. Tokens never expire,
// so links in old emails keep working (required for CAN-SPAM: at least 30 days).
// Uses Web Crypto (crypto.subtle) rather than node:crypto because lib/email.ts is reachable from
// the Edge middleware bundle (middleware -> auth -> welcome-email -> email).
import { sql } from '@/lib/db';

const DOMAIN = 'zanmi-unsub:v1:';

function signingKey(): string | null {
    return process.env.UNSUBSCRIBE_SECRET || process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || null;
}

function siteUrl(): string {
    return (process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app').replace(/\/$/, '');
}

const enc = new TextEncoder();

function b64urlFromBytes(bytes: Uint8Array): string {
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function bytesFromB64url(s: string): Uint8Array | null {
    if (!/^[A-Za-z0-9_-]*$/.test(s)) return null;
    try {
        const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
        const bin = atob(b64);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return out;
    } catch {
        return null;
    }
}

async function mac(key: string, email: string): Promise<Uint8Array> {
    const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(DOMAIN + email)));
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    return diff === 0;
}

export function normalizeEmail(email: string): string {
    return (email || '').trim().toLowerCase();
}

export async function createUnsubscribeToken(email: string): Promise<string | null> {
    const key = signingKey();
    const e = normalizeEmail(email);
    if (!key || !e) return null;
    return `${b64urlFromBytes(enc.encode(e))}.${b64urlFromBytes(await mac(key, e))}`;
}

/** Returns the (lowercased) email the token was issued for, or null if it is invalid. */
export async function verifyUnsubscribeToken(token: string | null | undefined): Promise<string | null> {
    const key = signingKey();
    if (!key || !token || typeof token !== 'string' || token.length > 600) return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const emailBytes = bytesFromB64url(parts[0]);
    const sig = bytesFromB64url(parts[1]);
    if (!emailBytes || !sig) return null;
    let email: string;
    try {
        email = new TextDecoder('utf-8', { fatal: true }).decode(emailBytes);
    } catch {
        return null;
    }
    if (!email.includes('@') || email !== normalizeEmail(email)) return null;
    const expected = await mac(key, email);
    return constantTimeEqual(sig, expected) ? email : null;
}

/** Page link for the email footer and the RFC 8058 one-click POST endpoint for the List-Unsubscribe header. */
export async function buildUnsubscribeUrls(email: string): Promise<{ pageUrl: string; oneClickUrl: string } | null> {
    const token = await createUnsubscribeToken(email);
    if (!token) return null;
    const t = encodeURIComponent(token);
    return {
        pageUrl: `${siteUrl()}/unsubscribe?token=${t}`,
        oneClickUrl: `${siteUrl()}/api/unsubscribe?token=${t}`,
    };
}

/** Sets the opt-out flag for every account with this email. Returns the number of accounts updated. */
export async function setEmailOptOut(email: string, optedOut: boolean): Promise<number> {
    const e = normalizeEmail(email);
    if (!e) return 0;
    const rows = await sql`
        UPDATE users
        SET marketing_opt_out = ${optedOut},
            marketing_opt_out_at = ${optedOut ? sql`NOW()` : null}
        WHERE LOWER(email) = ${e}
        RETURNING id
    `;
    // Keep the older evening check-in flag in sync where a settings row exists (best effort).
    if (rows.length > 0) {
        await sql`
            UPDATE user_settings SET notifs_enabled = ${!optedOut}
            WHERE user_id::text = ANY(${rows.map((r: any) => String(r.id))})
        `.catch(() => {});
    }
    return rows.length;
}

/** True if any account with this email has opted out. Errors are reported to the caller. */
export async function isEmailOptedOut(email: string): Promise<boolean> {
    const e = normalizeEmail(email);
    if (!e) return false;
    const rows = await sql`SELECT 1 FROM users WHERE LOWER(email) = ${e} AND marketing_opt_out = TRUE LIMIT 1`;
    return rows.length > 0;
}

export function maskEmail(email: string): string {
    const [user, domain] = email.split('@');
    if (!domain) return '***';
    const shown = user.length <= 2 ? user[0] : user.slice(0, 2);
    return `${shown}${'*'.repeat(Math.max(1, Math.min(6, user.length - shown.length)))}@${domain}`;
}
