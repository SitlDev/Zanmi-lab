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

        const body = await req.json().catch(() => ({}));
        const targetInterval = (body.interval === 'annual' || body.interval === 'year') ? 'annual' : 'monthly';
        // A promo code is only forwarded to checkout (which validates it and applies the coupon)
        // when the caller passes one explicitly. `applyDiscount` was removed in #4 while still
        // being referenced below, which threw a ReferenceError (500) for users without a paid
        // subscription instead of redirecting them to checkout. The blanket `discount: true`
        // flag no longer grants a discount (#4 retired the default 15% offer).
        const rawCode = typeof body.code === 'string' ? body.code.trim().toLowerCase() : '';
        const promoCode = ['15off', 'welcome15'].includes(rawCode) ? rawCode : null;

        const rows = await sql`SELECT stripe_customer_id, stripe_subscription_id, plan_id, metadata FROM users WHERE id = ${user.id} LIMIT 1`;
        const profile = rows[0] || null;

        // Target price IDs for monthly ($9.99/mo) and annual ($99/yr)
        let targetPriceId: string;
        if (targetInterval === 'annual') {
            const annualPriceId = process.env.STRIPE_PRICE_SOULMATE_ANNUAL;
            if (!annualPriceId) {
                return NextResponse.json({ error: 'Annual pricing not configured' }, { status: 500 });
            }
            targetPriceId = annualPriceId;
        } else {
            const monthlyPriceId = process.env.STRIPE_PRICE_SOULMATE_MONTHLY;
            if (!monthlyPriceId) {
                return NextResponse.json({ error: 'Monthly pricing not configured' }, { status: 500 });
            }
            targetPriceId = monthlyPriceId;
        }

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
            return NextResponse.json({
                error: 'No active paid subscription found to upgrade. Please use checkout to subscribe.',
                redirectUrl: `/checkout?pack=zanmi_plus&interval=${targetInterval}${promoCode ? `&discount=${promoCode}` : ''}`
            }, { status: 400 });
        }

        // Retrieve subscription details
        const sub = await stripe.subscriptions.retrieve(subscriptionId);
        const subItemId = sub.items.data[0]?.id;

        if (!subItemId) {
            return NextResponse.json({ error: 'Subscription item not found' }, { status: 400 });
        }

        // Update subscription with proration
        const updatedSub = await stripe.subscriptions.update(subscriptionId, {
            items: [
                {
                    id: subItemId,
                    price: targetPriceId,
                }
            ],
            proration_behavior: 'create_prorations',
            cancel_at_period_end: false, // Ensure active if it was pending cancellation
        });

        // Update database user state
        await sql`
            UPDATE users
            SET plan_id = 'soulmate',
                metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
                    'subscription_interval', ${targetInterval},
                    'subscription_canceling', false,
                    'last_plan_upgrade_at', NOW()::text
                )
            WHERE id = ${user.id}
        `;

        const intervalText = targetInterval === 'annual'
            ? 'Annual Plan (~$8.25/mo — $99/yr)'
            : 'Monthly Plan ($9.99/mo)';

        return NextResponse.json({
            success: true,
            message: `Successfully switched to Zanmi+ ${intervalText}! Prorated charges or credits have been applied.`,
            subscriptionId: updatedSub.id,
            interval: targetInterval,
        });
    } catch (err: any) {
        console.error('[Stripe Upgrade Subscription Error]:', err);
        return NextResponse.json({ error: err.message || 'Failed to update subscription' }, { status: 500 });
    }
}
