import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { getPriceId, STRIPE_PRODUCTS, PackId } from '@/lib/stripe-products';
import { getAuthUser } from '@/lib/session';

export async function POST(req: NextRequest) {
    try {
        const user = await getAuthUser();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { packId } = await req.json() as { packId: PackId };
        if (!packId || !STRIPE_PRODUCTS[packId]) {
            return NextResponse.json({ error: 'Invalid pack ID' }, { status: 400 });
        }

        const product = STRIPE_PRODUCTS[packId];
        const priceId = getPriceId(packId);
        const origin = req.headers.get('origin') || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

        // Cast to `any` — Stripe SDK typings in v21 don't expose ui_mode:'embedded'
        // but the runtime API supports it. Remove cast when upgrading to Stripe v18+.
        const session = await (stripe.checkout.sessions.create as any)({
            ui_mode: 'embedded',
            mode: product.mode,
            automatic_payment_methods: {
                enabled: true,
            },
            line_items: [{ price: priceId, quantity: 1 }],
            return_url: `${origin}/checkout/complete?session_id={CHECKOUT_SESSION_ID}&pack=${packId}`,
            customer_email: user.email,
            metadata: {
                userId: user.id,
                packId,
                userEmail: user.email ?? '',
                adConsent: req.cookies.get('zanmi_ad_consent')?.value === '1' ? '1' : '0',
            },
            ...(product.mode === 'subscription' ? {
                subscription_data: {
                    metadata: { userId: user.id, packId },
                },
            } : {}),
        });

        return NextResponse.json({ clientSecret: session.client_secret });
    } catch (err: any) {
        console.error('[Embedded Checkout] Error:', err.message);
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}
