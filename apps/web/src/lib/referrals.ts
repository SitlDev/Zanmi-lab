import { randomInt } from 'crypto';
import { sql } from '@/lib/db';
import {
    REFERRAL_CURRENCY,
    REFERRAL_MAX_REWARDS,
    REFERRAL_REWARD_CENTS,
    generateReferralCode,
    isQualifyingPayment,
    normalizeReferralCode,
    referralLink,
    selfReferralReason,
} from '@/lib/referral-rules';

/** This user's invite code. Created the first time it is asked for. */
export async function getOrCreateReferralCode(userId: string): Promise<string> {
    const rows = await sql`SELECT referral_code FROM users WHERE id = ${userId} LIMIT 1`;
    if (rows.length === 0) throw new Error('User not found');
    if (rows[0].referral_code) return rows[0].referral_code as string;

    for (let attempt = 0; attempt < 6; attempt++) {
        const code = generateReferralCode((max) => randomInt(max));
        try {
            const updated = await sql`
                UPDATE users SET referral_code = ${code}
                WHERE id = ${userId} AND referral_code IS NULL
                RETURNING referral_code
            `;
            if (updated.length > 0) return updated[0].referral_code as string;
            // Someone else (another tab) filled it first.
            const again = await sql`SELECT referral_code FROM users WHERE id = ${userId} LIMIT 1`;
            if (again[0]?.referral_code) return again[0].referral_code as string;
        } catch (err: any) {
            if (err?.code !== '23505') throw err; // 23505 = code collision, try another
        }
    }
    throw new Error('Could not create a referral code');
}

/**
 * Called right after a brand-new account is created. Records who invited them.
 * Never throws: a referral problem must not break signup.
 * Existing accounts are never passed in, so only new sign-ups can be referred.
 */
export async function attachReferralToNewUser(refereeId: string, refereeEmail: string, rawCode: unknown): Promise<void> {
    try {
        const code = normalizeReferralCode(rawCode);
        if (!code) return;

        const referrers = await sql`
            SELECT id, email, stripe_customer_id FROM users WHERE referral_code = ${code} LIMIT 1
        `;
        const referrer = referrers[0];
        if (!referrer) return;

        const reason = selfReferralReason({
            referrerId: String(referrer.id),
            refereeId,
            referrerEmail: referrer.email,
            refereeEmail,
            referrerStripeCustomerId: referrer.stripe_customer_id,
        });

        if (reason === 'same_user') return; // nothing to record

        if (reason) {
            await sql`
                INSERT INTO referrals (referrer_id, referee_id, code, status, reject_reason)
                VALUES (${referrer.id}, ${refereeId}, ${code}, 'rejected', ${reason})
                ON CONFLICT (referee_id) DO NOTHING
            `;
            return;
        }

        await sql`
            INSERT INTO referrals (referrer_id, referee_id, code, status)
            VALUES (${referrer.id}, ${refereeId}, ${code}, 'pending')
            ON CONFLICT (referee_id) DO NOTHING
        `;
    } catch (err: any) {
        console.error('[Referral] attach failed (signup not affected):', err?.message);
    }
}

/** Legacy: the friend no longer gets a referral discount, so checkout no longer tags sessions with a referral id. Kept so the webhook import stays valid. */
export async function markRefereeDiscountUsed(referralId: string): Promise<void> {
    try {
        await sql`UPDATE referrals SET referee_discount_at = now() WHERE id = ${referralId} AND referee_discount_at IS NULL`;
    } catch (err: any) {
        console.error('[Referral] mark discount used failed:', err?.message);
    }
}

async function ensureStripeCustomerId(user: { id: string; email: string | null; name?: string | null; stripe_customer_id?: string | null }): Promise<string> {
    if (user.stripe_customer_id) return user.stripe_customer_id;
    if (!user.email) throw new Error('Referrer has no email, cannot create a Stripe customer');
    const { stripe } = await import('@/lib/stripe');
    const existing = await stripe.customers.list({ email: user.email, limit: 1 });
    const customerId = existing.data.length > 0
        ? existing.data[0].id
        : (await stripe.customers.create({
            email: user.email,
            name: user.name || user.email.split('@')[0],
            metadata: { userId: user.id },
        })).id;
    await sql`UPDATE users SET stripe_customer_id = ${customerId} WHERE id = ${user.id} AND stripe_customer_id IS NULL`;
    return customerId;
}

export type RewardOutcome =
    | { rewarded: true; referralId: string; referrerId: string }
    | { rewarded: false; reason: 'not_qualifying' | 'no_pending_referral' | 'self_referral' | 'capped' | 'stripe_error' };

/**
 * Called when an invoice is paid for the referred user's subscription.
 * Gives the referrer one free month (a $9.99 credit), once, and only when the friend paid real money.
 * Safe to call on every invoice: only the first qualifying payment rewards.
 * Never throws; on a Stripe failure the referral goes back to pending, so the next paid invoice retries.
 */
export async function rewardReferrerForPayment(
    refereeId: string,
    invoice: { id?: string | null; amount_paid?: number | null },
): Promise<RewardOutcome> {
    if (!isQualifyingPayment(invoice.amount_paid)) return { rewarded: false, reason: 'not_qualifying' };

    let claimed: { id: string; referrer_id: string } | null = null;
    try {
        const pending = await sql`
            SELECT r.id, r.referrer_id,
                   ru.email AS referrer_email, ru.name AS referrer_name, ru.stripe_customer_id AS referrer_customer,
                   eu.email AS referee_email, eu.stripe_customer_id AS referee_customer
            FROM referrals r
            JOIN users ru ON ru.id = r.referrer_id
            JOIN users eu ON eu.id = r.referee_id
            WHERE r.referee_id = ${refereeId} AND r.status = 'pending'
            LIMIT 1
        `;
        const ref = pending[0];
        if (!ref) return { rewarded: false, reason: 'no_pending_referral' };

        // Second look at self-referral, now that the Stripe customers exist.
        const selfReason = selfReferralReason({
            referrerId: String(ref.referrer_id),
            refereeId,
            referrerEmail: ref.referrer_email,
            refereeEmail: ref.referee_email,
            referrerStripeCustomerId: ref.referrer_customer,
            refereeStripeCustomerId: ref.referee_customer,
        });
        if (selfReason) {
            await sql`UPDATE referrals SET status = 'rejected', reject_reason = ${selfReason} WHERE id = ${ref.id} AND status = 'pending'`;
            return { rewarded: false, reason: 'self_referral' };
        }

        // Claim it inside a transaction that holds a per-referrer lock, so two payments landing together
        // cannot push someone past the cap or reward the same referral twice.
        const outcome = await sql.begin(async (tx: any) => {
            await tx`SELECT pg_advisory_xact_lock(hashtext(${'referral:' + String(ref.referrer_id)}))`;
            const count = await tx`SELECT count(*)::int AS n FROM referrals WHERE referrer_id = ${ref.referrer_id} AND status = 'rewarded'`;
            if ((count[0]?.n ?? 0) >= REFERRAL_MAX_REWARDS) {
                await tx`UPDATE referrals SET status = 'capped' WHERE id = ${ref.id} AND status = 'pending'`;
                return 'capped' as const;
            }
            const upd = await tx`
                UPDATE referrals
                SET status = 'rewarded', rewarded_at = now(), referee_paid_at = now(),
                    reward_cents = ${REFERRAL_REWARD_CENTS}, stripe_invoice_id = ${invoice.id ?? null}
                WHERE id = ${ref.id} AND status = 'pending'
                RETURNING id
            `;
            return upd.length > 0 ? ('claimed' as const) : ('lost' as const);
        });
        if (outcome === 'capped') return { rewarded: false, reason: 'capped' };
        if (outcome === 'lost') return { rewarded: false, reason: 'no_pending_referral' };
        claimed = { id: String(ref.id), referrer_id: String(ref.referrer_id) };

        // Credit the referrer. The idempotency key means a retry can never credit twice.
        const customerId = await ensureStripeCustomerId({
            id: String(ref.referrer_id),
            email: ref.referrer_email,
            name: ref.referrer_name,
            stripe_customer_id: ref.referrer_customer,
        });
        const { stripe } = await import('@/lib/stripe');
        const txn = await stripe.customers.createBalanceTransaction(
            customerId,
            {
                amount: -REFERRAL_REWARD_CENTS, // negative = credit to the customer
                currency: REFERRAL_CURRENCY,
                description: 'Zanmi referral reward: one free month of Zanmi+',
                metadata: { referralId: claimed.id, refereeId },
            },
            { idempotencyKey: `referral-reward-${claimed.id}` },
        );
        await sql`UPDATE referrals SET stripe_balance_txn_id = ${txn.id} WHERE id = ${claimed.id}`;

        // Tell the referrer. Best effort.
        if (ref.referrer_email) {
            try {
                const { sendEmail } = await import('@/lib/email');
                const { getEmailHtml } = await import('@/lib/email-template');
                const siteUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://zanmi.app';
                await sendEmail({
                    from: 'Zanmi <hello@zanmi.app>',
                    to: ref.referrer_email,
                    subject: 'You earned a free month of Zanmi+',
                    html: getEmailHtml({
                        title: 'A friend you invited just subscribed',
                        body: `<p style="font-size: 14px; line-height: 1.7;">Thank you for sharing Zanmi. Your friend just paid for Zanmi+, so you earned one free month. It comes off your next Zanmi+ invoice automatically. On an annual plan, that is your renewal.</p>`,
                        buttonUrl: `${siteUrl}/app/settings`,
                        buttonText: 'See my invite link',
                    }),
                });
            } catch (mailErr: any) {
                console.error('[Referral] reward email failed:', mailErr?.message);
            }
        }

        return { rewarded: true, referralId: claimed.id, referrerId: claimed.referrer_id };
    } catch (err: any) {
        console.error('[Referral] reward failed:', err?.message);
        if (claimed) {
            // Put it back so the next paid invoice tries again. The idempotency key prevents a double credit.
            await sql`
                UPDATE referrals SET status = 'pending', rewarded_at = NULL, referee_paid_at = NULL, reward_cents = NULL
                WHERE id = ${claimed.id} AND status = 'rewarded' AND stripe_balance_txn_id IS NULL
            `.catch(() => {});
        }
        return { rewarded: false, reason: 'stripe_error' };
    }
}

export interface ReferralSummary {
    code: string;
    link: string;
    signedUp: number;
    rewarded: number;
    cap: number;
    rewardDollars: string;
}

export async function getReferralSummary(userId: string): Promise<ReferralSummary> {
    const code = await getOrCreateReferralCode(userId);
    const rows = await sql`
        SELECT
            count(*) FILTER (WHERE status IN ('pending', 'rewarded', 'capped'))::int AS signed_up,
            count(*) FILTER (WHERE status = 'rewarded')::int AS rewarded
        FROM referrals WHERE referrer_id = ${userId}
    `;
    return {
        code,
        link: referralLink(code, process.env.NEXT_PUBLIC_APP_URL),
        signedUp: rows[0]?.signed_up ?? 0,
        rewarded: rows[0]?.rewarded ?? 0,
        cap: REFERRAL_MAX_REWARDS,
        rewardDollars: (REFERRAL_REWARD_CENTS / 100).toFixed(2),
    };
}
