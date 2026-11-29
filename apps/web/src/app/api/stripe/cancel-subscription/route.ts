import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { sql } from '@/lib/db';
import { getAuthUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
    try {
        const user = await getAuthUser();
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const rows = await sql`SELECT stripe_customer_id, stripe_subscription_id, plan_id FROM users WHERE id = ${user.id} LIMIT 1`;
        const profile = rows[0] || null;

        let subscriptionId = profile?.stripe_subscription_id;

        // If subscriptionId not saved on user, search customer subscriptions in Stripe
        if (!subscriptionId && profile?.stripe_customer_id) {
            const subs = await stripe.subscriptions.list({
                customer: profile.stripe_customer_id,
                status: 'active',
                limit: 1,
            });
            if (subs.data.length > 0) {
                subscriptionId = subs.data[0].id;
            }
        }

        if (!subscriptionId) {
            // If no active Stripe subscription, revert plan_id to 'signal' in DB if currently free
            await sql`UPDATE users SET plan_id = 'signal' WHERE id = ${user.id}`;
            return NextResponse.json({
                success: true,
                message: 'No active paid subscription found in Stripe. Your account is on the Signal (Free) tier.'
            });
        }

        // Set subscription to cancel at period end so the user retains paid features until the end of their current billing cycle
        const updatedSub = await stripe.subscriptions.update(subscriptionId, {
            cancel_at_period_end: true,
        });

        // Record cancel flag in metadata
        await sql`
            UPDATE users
            SET metadata = COALESCE(metadata, '{}'::jsonb) || '{"subscription_canceling": true}'::jsonb
            WHERE id = ${user.id}
        `;

        const sub: any = updatedSub;
        const periodEnd = sub.current_period_end
            ? new Date(sub.current_period_end * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
            : 'end of billing period';

        return NextResponse.json({
            success: true,
            message: `Your subscription will cancel at the end of your billing cycle on ${periodEnd}. You will retain full access until then.`,
            cancelAt: sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : null,
        });
    } catch (err: any) {
        console.error('[Stripe Cancel Subscription Error]:', err);
        return NextResponse.json({ error: err.message || 'Failed to cancel subscription' }, { status: 500 });
    }
}
