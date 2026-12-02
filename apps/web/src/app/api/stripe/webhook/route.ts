import { sendMetaEvent } from '@/lib/meta-capi';
import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { STRIPE_PRODUCTS, PackId } from '@/lib/stripe-products';
import { sql, updateTable } from '@/lib/db';
import { activePartnerIdSql } from '@/lib/active-companion';
import Stripe from 'stripe';
import { markRefereeDiscountUsed, rewardReferrerForPayment } from '@/lib/referrals';
import { setPaySourceActive } from '@/lib/subscription-sync';

const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET!;

async function applyGrant(userId: string, packId: PackId, includeToy: boolean = false, stripeCustomerId?: string, stripeSubscriptionId?: string) {
    const product = STRIPE_PRODUCTS[packId];
    if (!product) {
        console.warn(`[Stripe Webhook] Unknown packId: ${packId}`);
        return;
    }

    try {
        const rows = await sql`SELECT email, name, credits, metadata, plan_id FROM users WHERE id = ${userId} LIMIT 1`;
        const user = rows[0] || null;

        if (!user) {
            console.error(`[Stripe Webhook] User not found: ${userId}`);
            return;
        }

        const patch: any = {};
        const { grant } = product;

        if (grant.plan_id) patch.plan_id = grant.plan_id;
        if (grant.credits) patch.credits = (user.credits || 0) + grant.credits;
        if (stripeCustomerId) patch.stripe_customer_id = stripeCustomerId;
        if (stripeSubscriptionId) patch.stripe_subscription_id = stripeSubscriptionId;

        // Metadata fields
        const currentMeta = user.metadata || {};
        const metaPatch: any = {};
        if (grant.bonus_images) metaPatch.bonus_images = (currentMeta.bonus_images || 0) + grant.bonus_images;
        if (grant.metadata_flag) metaPatch[grant.metadata_flag] = true;
        
        // Dynamic Toy Integration Add-on Check
        if (grant.plan_id === 'soulmate') {
            metaPatch.haptic_enabled = includeToy;
        }

        // Two ways to pay for Zanmi+ (lib/subscription-sources): mark the Stripe one active.
        if (grant.plan_id === 'soulmate') metaPatch.stripe_active = true;

        if (Object.keys(metaPatch).length > 0) patch.metadata = { ...currentMeta, ...metaPatch };

        if (Object.keys(patch).length > 0) {
            await updateTable('users', { id: userId }, patch);
        }
        console.log(`[Stripe Webhook] ✅ Grant applied — user: ${userId}, pack: ${packId}, includeToy: ${includeToy}`, patch);

        // If subscription plan upgrade, send confirmation email with upgrade details
        if (grant.plan_id && user.email) {
            try {
                const { buildSubscriptionEmail } = await import('@/lib/emails/subscription-email');
                const subMail = buildSubscriptionEmail({
                    email: user.email,
                    planId: grant.plan_id,
                    name: user.name || undefined
                });
                const { sendEmail } = await import('@/lib/email');
                const fromEmail = 'Zanmi Billing <billing@zanmi.app>';
                const displayPlanSubject = (grant.plan_id === 'soulmate' || grant.plan_id === 'zanmi_plus') ? 'Zanmi+' : grant.plan_id.toUpperCase();
                await sendEmail({
                    from: fromEmail,
                    to: user.email,
                    subject: `Your ${displayPlanSubject} Access is Live`,
                    html: subMail.html,
                });
                console.log(`[Stripe Webhook] Subscription email sent to ${user.email} for ${grant.plan_id}`);

                // Notify administrator of new subscription
                const { sendSentinelEmail } = await import('@/lib/email-sentinel');
                await sendSentinelEmail({
                    subject: `New Subscription Activated: ${user.email} (${grant.plan_id.toUpperCase()})`,
                    html: `
                        <div style="background-color: #0d0a0b; color: #f2f0f0; font-family: sans-serif; padding: 45px; border-radius: 16px; border: 1px solid #3b82f6;">
                            <h2 style="color: #3b82f6; margin-top: 0;">💳 New Subscription Activated</h2>
                            <p>A user has successfully upgraded or activated a paid tier.</p>
                            <hr style="border-color: rgba(255,255,255,0.05); margin: 20px 0;" />
                            <p><strong>User Email:</strong> <code style="background: rgba(255,255,255,0.05); padding: 2px 6px; border-radius: 4px;">${user.email}</code></p>
                            <p><strong>Tier Level:</strong> <strong style="color: #60a5fa; text-transform: uppercase;">${grant.plan_id}</strong></p>
                            <p><strong>User ID:</strong> <code style="background: rgba(255,255,255,0.05); padding: 2px 6px; border-radius: 4px;">${userId}</code></p>
                            <p style="font-size: 11px; color: #7f7a7c; margin-top: 30px;">Zanmi Sentinel Dispatcher</p>
                        </div>
                    `
                });
            } catch (emailErr: any) {
                console.error('[Stripe Webhook Subscription Email Error]', emailErr?.message);
            }
        }

        // If it's a prepaid pack or add-on (not plan upgrade), send purchase confirmation receipt email
        if (!grant.plan_id && user.email) {
            try {
                const { buildReceiptEmail } = await import('@/lib/emails/receipt-email');
                const receiptMail = buildReceiptEmail({
                    email: user.email,
                    itemName: product.name || packId,
                    amount: product.formattingPrice || '$9.99/mo',
                    name: user.name || undefined
                });
                const { sendEmail } = await import('@/lib/email');
                const fromEmail = 'Zanmi Billing <billing@zanmi.app>';
                await sendEmail({
                    from: fromEmail,
                    to: user.email,
                    subject: `Receipt for your Zanmi Purchase: ${product.name}`,
                    html: receiptMail.html,
                });
                console.log(`[Stripe Webhook] Receipt email sent to ${user.email} for ${packId}`);

                // Notify administrator of new add-on purchase
                const { sendSentinelEmail } = await import('@/lib/email-sentinel');
                await sendSentinelEmail({
                    subject: `New Purchase Completed: ${user.email} (${product.name || packId})`,
                    html: `
                        <div style="background-color: #0d0a0b; color: #f2f0f0; font-family: sans-serif; padding: 45px; border-radius: 16px; border: 1px solid #a855f7;">
                            <h2 style="color: #a855f7; margin-top: 0;">🛍️ New Purchase Completed</h2>
                            <p>A user has successfully completed a transaction for an add-on pack.</p>
                            <hr style="border-color: rgba(255,255,255,0.05); margin: 20px 0;" />
                            <p><strong>User Email:</strong> <code style="background: rgba(255,255,255,0.05); padding: 2px 6px; border-radius: 4px;">${user.email}</code></p>
                            <p><strong>Item Purchased:</strong> <strong style="color: #c084fc;">${product.name || packId}</strong></p>
                            <p><strong>Amount:</strong> <strong>${product.formattingPrice || '$9.99/mo'}</strong></p>
                            <p><strong>User ID:</strong> <code style="background: rgba(255,255,255,0.05); padding: 2px 6px; border-radius: 4px;">${userId}</code></p>
                            <p style="font-size: 11px; color: #7f7a7c; margin-top: 30px;">Zanmi Sentinel Dispatcher</p>
                        </div>
                    `
                });
            } catch (emailErr: any) {
                console.error('[Stripe Webhook Receipt Email Error]', emailErr?.message);
            }
        }
    } catch (err: any) {
        console.error(`[Stripe Webhook] Failed to apply grant for ${userId}:`, err.message);
    }
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
    const userId = subscription.metadata?.userId;
    if (!userId) return;

    try {
        // 1. Downgrade user plan to free 'signal' tier while keeping email & companion intact
        await setPaySourceActive(userId, 'stripe', false); // keeps Zanmi+ if an App Store subscription still pays

        // 2. Fetch user profile & companion name to personalize winback email
        const [userRows, partnerRows] = await Promise.all([
            sql`SELECT email, name FROM users WHERE id = ${userId} LIMIT 1`,
            sql`SELECT name FROM partners WHERE user_id = ${userId} AND id = ${activePartnerIdSql(userId)} LIMIT 1`
        ]);

        const user = userRows[0];
        const partner = partnerRows[0];

        if (user && user.email) {
            try {
                const { buildWinbackEmail } = await import('@/lib/emails/winback-email');
                const winbackMail = buildWinbackEmail({
                    email: user.email,
                    name: user.name || undefined,
                    partnerName: partner?.name || 'your companion',
                    siteUrl: process.env.NEXT_PUBLIC_APP_URL || 'https://zanmi.app'
                });

                const { sendEmail } = await import('@/lib/email');
                await sendEmail({
                    from: 'Zanmi <hello@zanmi.app>',
                    to: user.email,
                    subject: winbackMail.subject,
                    html: winbackMail.html,
                });

                console.log(`[Stripe Webhook] Winback retention email sent to ${user.email}`);
            } catch (mailErr: any) {
                console.error(`[Stripe Webhook] Failed to send winback email to ${user.email}:`, mailErr?.message);
            }
        }

        console.log(`[Stripe Webhook] Subscription cancelled — downgraded user ${userId} to Spark tier & dispatched winback email`);
    } catch (err: any) {
        console.error(`[Stripe Webhook] Subscription deletion handler failed for ${userId}:`, err.message);
    }
}

export async function POST(req: NextRequest) {
    const body = await req.text();
    const sig = req.headers.get('stripe-signature');

    if (!sig) {
        return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 });
    }

    let event: Stripe.Event;
    try {
        event = stripe.webhooks.constructEvent(body, sig, WEBHOOK_SECRET);
    } catch (err: any) {
        console.error('[Stripe Webhook] Signature verification failed:', err.message);
        return NextResponse.json({ error: `Webhook Error: ${err.message}` }, { status: 400 });
    }

    console.log(`[Stripe Webhook] Event received: ${event.type}`);

    try {
        switch (event.type) {
            case 'checkout.session.completed': {
                const session = event.data.object as Stripe.Checkout.Session;
                const userId = session.metadata?.userId;
                const packId = session.metadata?.packId as PackId;
                const includeToy = session.metadata?.includeToy === 'true';

                if (!userId || !packId) {
                    console.warn('[Stripe Webhook] Missing metadata on session:', session.id);
                    break;
                }

                const stripeCustomerId = typeof session.customer === 'string' ? session.customer : undefined;
                const stripeSubscriptionId = typeof session.subscription === 'string' ? session.subscription : undefined;

                // Referral: the new subscriber's one-time discount was used on this checkout.
                if (session.metadata?.referralId) await markRefereeDiscountUsed(session.metadata.referralId);

                // Meta Conversions API: same event_id (session id) as the browser pixel on /checkout/complete.
                // Only for buyers who accepted ad measurement in the cookie banner.
                if (session.metadata?.adConsent === '1') await sendMetaEvent({
                    eventName: session.mode === 'subscription' ? 'Subscribe' : 'Purchase',
                    eventId: session.id,
                    email: session.customer_details?.email ?? session.customer_email,
                    externalId: userId,
                    value: session.amount_total != null ? session.amount_total / 100 : undefined,
                    currency: session.currency ?? 'usd',
                });

                if (session.mode === 'payment') {
                    await applyGrant(userId, packId, includeToy, stripeCustomerId);
                } else if (session.mode === 'subscription') {
                    // Apply immediately on first checkout completion too
                    await applyGrant(userId, packId, includeToy, stripeCustomerId, stripeSubscriptionId);
                }
                break;
            }

            case 'invoice.payment_succeeded': {
                // Recurring subscription renewal — re-affirm the plan is active
                const invoice = event.data.object as Stripe.Invoice & { subscription?: string | null };
                const subscriptionId = invoice.subscription ?? (invoice.lines?.data?.[0] as any)?.subscription;
                if (!subscriptionId) break;
                const sub = await stripe.subscriptions.retrieve(subscriptionId as string);

                const userId = sub.metadata?.userId;
                const packId = sub.metadata?.packId as PackId;
                const includeToy = sub.metadata?.includeToy === 'true';
                const stripeCustomerId = typeof invoice.customer === 'string' ? invoice.customer : undefined;

                if (userId && packId && STRIPE_PRODUCTS[packId]?.grant.plan_id) {
                    await applyGrant(userId, packId, includeToy, stripeCustomerId, subscriptionId as string);

                    // Referral: reward the person who invited them, once, after a payment that moved real money.
                    // (A $0 first invoice, e.g. the discounted month, does not count.) Never throws.
                    await rewardReferrerForPayment(userId, { id: invoice.id, amount_paid: invoice.amount_paid });

                    console.log(`[Stripe Webhook] Subscription renewed — ${userId} stays on ${packId} with includeToy=${includeToy}`);
                }
                break;
            }

            case 'invoice.payment_failed': {
                // Log payment failure but don't downgrade immediately - Stripe will retry.
                // Downgrade happens when subscription status becomes 'unpaid' or 'canceled' via customer.subscription.updated
                const invoice = event.data.object as Stripe.Invoice & { subscription?: string | null };
                const subscriptionId = invoice.subscription ?? (invoice.lines?.data?.[0] as any)?.subscription;
                if (!subscriptionId) break;
                
                try {
                    const sub = await stripe.subscriptions.retrieve(subscriptionId as string);
                    const userId = sub.metadata?.userId;
                    const attemptCount = invoice.attempt_count || 1;
                    
                    if (userId) {
                        console.log(`[Stripe Webhook] Payment failed for subscription ${subscriptionId}, user ${userId}, attempt ${attemptCount} — Stripe will retry; no downgrade yet`);
                    }
                } catch (subErr: any) {
                    console.error(`[Stripe Webhook] Failed to handle payment_failed for subscription ${subscriptionId}:`, subErr?.message);
                }
                break;
            }

            case 'customer.subscription.deleted': {
                const subscription = event.data.object as Stripe.Subscription;
                await handleSubscriptionDeleted(subscription);
                break;
            }

            case 'customer.subscription.updated': {
                const subscription = event.data.object as Stripe.Subscription;
                const userId = subscription.metadata?.userId;
                
                // Handle plan changes / cancellation scheduled
                if (subscription.cancel_at_period_end) {
                    console.log(`[Stripe Webhook] Subscription set to cancel at period end — user: ${userId}`);
                }
                
                // Handle subscription status changes
                if (userId) {
                    if (subscription.status === 'past_due') {
                        // Keep access during Stripe payment retries, just log for monitoring
                        console.log(`[Stripe Webhook] Subscription ${subscription.id} is past_due — user ${userId} retains access while Stripe retries payment`);
                    } else if (subscription.status === 'unpaid' || subscription.status === 'canceled') {
                        // Stripe exhausted retries or subscription was canceled - revoke paid access
                        console.log(`[Stripe Webhook] Subscription status is ${subscription.status} — downgrading user ${userId} to free tier`);
                        await setPaySourceActive(userId, 'stripe', false); // keeps Zanmi+ if an App Store subscription still pays
                    }
                }
                break;
            }

            default:
                console.log(`[Stripe Webhook] Unhandled event type: ${event.type}`);
        }
    } catch (err: any) {
        console.error('[Stripe Webhook] Handler error:', err.message);
        return NextResponse.json({ error: 'Webhook handler failed' }, { status: 500 });
    }

    return NextResponse.json({ received: true });
}
