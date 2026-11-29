import { NextResponse } from 'next/server';
import { sql, updateTable } from '@/lib/db';
import { stripe } from '@/lib/stripe';
import { STRIPE_PRODUCTS } from '@/lib/stripe-products';
import { buildSubscriptionEmail } from '@/lib/emails/subscription-email';
import { sendEmail } from '@/lib/email';
import { requireCronAuth } from '@/lib/cron-auth';

// This endpoint should be triggered daily via a cron service (e.g. Vercel Cron, GitHub Actions)
export async function GET(request: Request) {
    // Basic security check to prevent random external hits, though usually handled by provider specific headers
    const denied = requireCronAuth(request);
    if (denied) return denied;

    try {
        // Find users on the 'signal' plan created more than 30 days ago
        // who have a valid Stripe subscription ID
        const usersToUpgrade = await sql`
            SELECT id, email, name, stripe_subscription_id 
            FROM users 
            WHERE plan_id = 'signal' 
              AND stripe_subscription_id IS NOT NULL
              AND created_at < NOW() - INTERVAL '30 days'
        `;

        const results = [];

        for (const user of usersToUpgrade) {
            try {
                const { id: userId, email, name, stripe_subscription_id } = user;
                
                const subscription = await stripe.subscriptions.retrieve(stripe_subscription_id);
                if (subscription && subscription.items.data.length > 0) {
                    const subItemId = subscription.items.data[0].id;
                    
                    // 1. Update subscription item to the Connect price, without prorating
                    await stripe.subscriptions.update(stripe_subscription_id, {
                        items: [{
                            id: subItemId,
                            price: process.env.STRIPE_PRICE_CONNECT || STRIPE_PRODUCTS.connect.priceEnvKey,
                        }],
                        proration_behavior: 'none',
                    });
                    
                    // 2. Grant 'connect' immediately in local DB
                    await updateTable('users', { id: userId }, { plan_id: 'connect' });

                    // 3. Log it and notify user
                    if (email) {
                        const subMail = buildSubscriptionEmail({
                            email: email,
                            planId: 'connect',
                            name: name || undefined
                        });
                        
                        await sendEmail({
                            from: 'Zanmi Billing <billing@zanmi.app>',
                            to: email,
                            subject: `You've unlocked the Connect Tier!`,
                            html: subMail.html,
                            isGroup: true,
                        });

                        // Log it via email_logs for admin dashboard
                        await sql`
                            INSERT INTO email_logs (user_email, subject, body_text)
                            VALUES (${email}, 'Auto-Upgraded to Connect (30 Days Elapsed)', 'User was on Signal tier for 30 days and was auto-upgraded to the Connect tier price on Stripe.')
                        `;
                    }
                    
                    results.push({ userId, status: 'success' });
                }
            } catch (err: any) {
                console.error(`Failed to upgrade user ${user.id}:`, err.message);
                results.push({ userId: user.id, status: 'error', error: err.message });
            }
        }

        return NextResponse.json({ success: true, processed: results.length, results });

    } catch (error: any) {
        console.error('Auto-upgrade cron failed:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
