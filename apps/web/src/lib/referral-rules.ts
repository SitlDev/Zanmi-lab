/**
 * Referral rules. Pure functions and constants only (no DB, no Stripe) so they are easy to test.
 *
 * The reward goes to the person who invited: one free month of Zanmi+, a $9.99 credit on their Stripe customer
 * balance, which Stripe takes off their next Zanmi+ invoice (on an annual plan that is the renewal; on the free
 * plan it is their first Zanmi+ invoice).
 * The friend gets no discount from the referral and pays full price, so other codes (such as Black Friday) still work for them.
 * The credit is only given after the friend has actually paid something (amount_paid > 0).
 */

export const REFERRAL_REWARD_CENTS = 999;
export const REFERRAL_CURRENCY = 'usd';
/** Most rewarded referrals one user can earn (a safety cap, not a promise of volume). */
export const REFERRAL_MAX_REWARDS = 10;
export const REFERRAL_COOKIE = 'zanmi_ref';
export const REFERRAL_COOKIE_DAYS = 30;

// No 0/O/1/I/L so codes are easy to read out loud.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const REFERRAL_CODE_LENGTH = 8;

export function generateReferralCode(randomInt: (max: number) => number): string {
    let out = '';
    for (let i = 0; i < REFERRAL_CODE_LENGTH; i++) out += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    return out;
}

/** Returns the clean code, or null when the input cannot be one of ours. */
export function normalizeReferralCode(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    const code = raw.trim().toUpperCase();
    if (code.length !== REFERRAL_CODE_LENGTH) return null;
    for (const ch of code) if (!CODE_ALPHABET.includes(ch)) return null;
    return code;
}

/**
 * One mailbox, many spellings: lowercases, drops "+tag", and for Gmail ignores dots and treats googlemail.com as gmail.com.
 * Used only to spot someone referring themselves with an alias of their own address.
 */
export function canonicalEmail(email: string | null | undefined): string {
    const e = String(email || '').trim().toLowerCase();
    const at = e.lastIndexOf('@');
    if (at < 1) return e;
    let local = e.slice(0, at);
    let domain = e.slice(at + 1);
    local = local.split('+')[0];
    if (domain === 'googlemail.com') domain = 'gmail.com';
    if (domain === 'gmail.com') local = local.replace(/\./g, '');
    return `${local}@${domain}`;
}

export interface SelfReferralCheck {
    referrerId: string;
    refereeId: string;
    referrerEmail?: string | null;
    refereeEmail?: string | null;
    referrerStripeCustomerId?: string | null;
    refereeStripeCustomerId?: string | null;
}

/** Returns why this is a self-referral, or null when it looks like two different people. */
export function selfReferralReason(c: SelfReferralCheck): string | null {
    if (c.referrerId === c.refereeId) return 'same_user';
    if (c.referrerEmail && c.refereeEmail && canonicalEmail(c.referrerEmail) === canonicalEmail(c.refereeEmail)) return 'same_email';
    if (c.referrerStripeCustomerId && c.refereeStripeCustomerId && c.referrerStripeCustomerId === c.refereeStripeCustomerId) return 'same_stripe_customer';
    return null;
}

/** Only a payment that moved real money counts. A $0 invoice (for example a 100% promo code) does not. */
export function isQualifyingPayment(amountPaidCents: number | null | undefined): boolean {
    return typeof amountPaidCents === 'number' && amountPaidCents > 0;
}

export function referralLink(code: string, baseUrl?: string): string {
    const base = (baseUrl || 'https://zanmi.app').replace(/\/+$/, '');
    // /landing, not /: the root URL redirects to /landing and would drop the query string.
    return `${base}/landing?ref=${code}`;
}
