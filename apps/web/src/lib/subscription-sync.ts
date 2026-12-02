import { sql } from '@/lib/db';
import { planAfterSourceChange, type PaySource } from '@/lib/subscription-sources';

/**
 * Records that one payment source (Stripe or the app stores) turned on/off for a user and updates plan_id
 * only when no other source still pays. Returns the new plan_id, or null if unchanged.
 */
export async function setPaySourceActive(
    userId: string,
    source: PaySource,
    active: boolean,
    extra: Record<string, any> = {},
): Promise<string | null> {
    const rows = await sql`SELECT plan_id, metadata, stripe_subscription_id FROM users WHERE id = ${userId} LIMIT 1`;
    if (!rows.length) throw new Error(`user ${userId} not found`);
    const u = rows[0];
    const metadata = { ...(u.metadata || {}), ...extra, [source === 'stripe' ? 'stripe_active' : 'store_active']: active };
    const nextPlan = planAfterSourceChange(source, active, {
        metadata: u.metadata,
        stripeSubscriptionId: u.stripe_subscription_id,
        planId: u.plan_id,
    });
    if (nextPlan) {
        await sql`UPDATE users SET metadata = ${sql.json(metadata)}, plan_id = ${nextPlan} WHERE id = ${userId}`;
    } else {
        await sql`UPDATE users SET metadata = ${sql.json(metadata)} WHERE id = ${userId}`;
    }
    return nextPlan;
}
