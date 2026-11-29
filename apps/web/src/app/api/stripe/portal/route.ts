import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { sql } from '@/lib/db';
import { getAuthUser } from '@/lib/session';

export async function POST(req: NextRequest) {
    const user = await getAuthUser();

    if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    try {
        const rows = await sql`SELECT stripe_customer_id, email FROM users WHERE id = ${user.id} LIMIT 1`;
        const profile = rows[0] || null;
        const userEmail = profile?.email || user.email || '';

        let targetCustomerId: string | null = profile?.stripe_customer_id || null;

        // 1. Verify if current customerId holds subscriptions
        if (targetCustomerId) {
            try {
                const existingSubs = await stripe.subscriptions.list({
                    customer: targetCustomerId,
                    limit: 1,
                });
                if (existingSubs.data.length === 0) {
                    // Force lookup if current customer ID has no subscriptions attached
                    targetCustomerId = null;
                }
            } catch (err) {
                targetCustomerId = null;
            }
        }

        // 2. Search Stripe customers by email to find the actual customer holding subscriptions
        if (!targetCustomerId && userEmail) {
            const customerList = await stripe.customers.list({
                email: userEmail,
                limit: 10,
            });

            for (const cust of customerList.data) {
                const subs = await stripe.subscriptions.list({
                    customer: cust.id,
                    limit: 1,
                });
                if (subs.data.length > 0) {
                    targetCustomerId = cust.id;
                    break;
                }
            }

            // Fallback: Use the first customer ID matching the email if no subscription list item returned
            if (!targetCustomerId && customerList.data.length > 0) {
                targetCustomerId = customerList.data[0].id;
            }
        }

        // 3. If still no customer ID found, create a new customer record in Stripe
        if (!targetCustomerId) {
            const newCustomer = await stripe.customers.create({
                email: userEmail,
                metadata: { userId: user.id },
            });
            targetCustomerId = newCustomer.id;
        }

        // Update PostgreSQL database with verified stripe_customer_id
        await sql`UPDATE users SET stripe_customer_id = ${targetCustomerId} WHERE id = ${user.id}`;

        const origin = req.headers.get('origin') || process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app';

        const session = await stripe.billingPortal.sessions.create({
            customer: targetCustomerId,
            return_url: `${origin}/app/settings`,
            configuration: process.env.STRIPE_PORTAL_CONFIG_ID || 'bpc_1TBahBEBFFLXmPshu0zZBaGw',
        });

        return NextResponse.json({ url: session.url });
    } catch (err: any) {
        console.error('[StripePortal] Error creating portal session:', err);
        return NextResponse.json({ error: err.message || 'Failed to create billing portal session' }, { status: 500 });
    }
}
