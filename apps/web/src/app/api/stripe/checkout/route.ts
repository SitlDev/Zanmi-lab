import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { getPriceId, PackId } from '@/lib/stripe-products';
import { getAuthUser } from '@/lib/session';
import { sql } from '@/lib/db';
import {
    BLACK_FRIDAY_CODE, BLACK_FRIDAY_COUPON_ID, BLACK_FRIDAY_PERCENT_OFF,
    blackFridayApplies, blackFridayEndsAtUnix, normalizeBlackFridayCode,
} from '@/lib/black-friday';

export async function POST(req: NextRequest) {
    try {
        const user = await getAuthUser();
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json().catch(() => ({})) as {
            packId?: string;
            isAnnual?: boolean;
            discountCode?: string;
            isDiscount?: boolean;
        };
        const reqPackId = body.packId || 'zanmi_plus';
        const isAnnual = body.isAnnual ?? false;
        const code = (body.discountCode || '').toLowerCase();
        const validDiscountCodes = ['15off', 'welcome15', '15', '25off', 'welcome25', '25', 'winback25', 'zanmi15', 'zanmi', BLACK_FRIDAY_CODE.toLowerCase()];
        // Black Friday has its own rules (10%, first year only, annual only, ends Dec 4 2026) and its own coupon below.
        // It must never fall into the 15%/25% "forever" coupons, which pick their coupon from the digits in the code.
        const isBlackFridayCode = normalizeBlackFridayCode(code) !== null;
        const hasValidDiscountCode = code && validDiscountCodes.includes(code);
        const isDiscount = body.isDiscount === true && hasValidDiscountCode && isAnnual && !isBlackFridayCode;

        // Fetch user profile + Stripe customer ID + created_at from DB
        const dbUsers = await sql`SELECT plan_id, stripe_customer_id, email, name, created_at, metadata FROM users WHERE id = ${user.id} LIMIT 1`;
        const dbUser = dbUsers[0];
        if (!dbUser) {
            return NextResponse.json({ error: 'User record not found' }, { status: 404 });
        }

        // Note: Weekly A/B pricing test has been disabled. All users see $9.99/mo.
        // Cohort tracking is retained for analytics purposes only.
        const cookieCohort = req.cookies.get('zanmi_pricing_cohort')?.value;
        const requestedCohort = (body as any).cohort || req.nextUrl.searchParams.get('cohort');
        const userCohort = (dbUser.metadata as any)?.pricing_cohort;
        const cohort = userCohort || requestedCohort || cookieCohort || 'A';

        // Persist pricing cohort on user profile metadata if not already anchored (for analytics)
        if (userCohort !== cohort) {
            await sql`
                UPDATE users
                SET metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('pricing_cohort', ${cohort}::text)
                WHERE id = ${user.id}
            `;
        }

        // Align all subscription requests to Zanmi+ (the sole subscription tier)
        const isSubscription = reqPackId !== 'toy_sync';
        const packId: PackId = isSubscription ? 'zanmi_plus' : (reqPackId as PackId);

        // Map Price ID for Annual or Monthly Zanmi+ ($9.99/mo or $99/yr)
        // IMPORTANT: Requires STRIPE_PRICE_SOULMATE_MONTHLY and STRIPE_PRICE_SOULMATE_ANNUAL env vars to be set
        let priceId: string;
        if (isSubscription) {
            if (isAnnual) {
                // Annual plan: $99/yr (~$8.25/mo, saves ~17%)
                const annualPriceId = process.env.STRIPE_PRICE_SOULMATE_ANNUAL;
                if (!annualPriceId) {
                    console.error('[Stripe Checkout] STRIPE_PRICE_SOULMATE_ANNUAL not configured');
                    return NextResponse.json(
                        { error: 'Annual pricing not configured. Please contact support.' },
                        { status: 500 }
                    );
                }
                priceId = annualPriceId;
            } else {
                // Monthly plan: $9.99/mo (standard rate for all users)
                const monthlyPriceId = process.env.STRIPE_PRICE_SOULMATE_MONTHLY;
                if (!monthlyPriceId) {
                    console.error('[Stripe Checkout] STRIPE_PRICE_SOULMATE_MONTHLY not configured');
                    return NextResponse.json(
                        { error: 'Monthly pricing not configured. Please contact support.' },
                        { status: 500 }
                    );
                }
                priceId = monthlyPriceId;
            }
        } else {
            priceId = getPriceId(packId);
        }

        const line_items = [{ price: priceId, quantity: 1 }];
        const mode = isSubscription ? 'subscription' : 'payment';
        const origin = req.headers.get('origin') || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

        if (!process.env.STRIPE_SECRET_KEY) {
            console.error('[Stripe Checkout] STRIPE_SECRET_KEY not set — cannot process payment');
            return NextResponse.json(
                { error: 'Payment system configuration error. Please contact support.' },
                { status: 500 }
            );
        }

        // Retrieve or Create Stripe Customer to enable 1-Click Payments (Stripe Link / Saved Cards)
        let customerId = dbUser.stripe_customer_id;
        if (!customerId) {
            const userEmail = user.email || dbUser.email;
            if (userEmail) {
                const existingCustomers = await stripe.customers.list({ email: userEmail, limit: 1 });
                if (existingCustomers.data.length > 0) {
                    customerId = existingCustomers.data[0].id;
                } else {
                    const newCustomer = await stripe.customers.create({
                        email: userEmail,
                        name: (user as any).name || dbUser.name || userEmail.split('@')[0],
                        metadata: { userId: user.id },
                    });
                    customerId = newCustomer.id;
                }
                await sql`UPDATE users SET stripe_customer_id = ${customerId} WHERE id = ${user.id}`;
            }
        }

        // Create Checkout Session with Stripe Link 1-click payment enabled
        const sessionPayload: any = {
            mode,
            line_items,
            allow_promotion_codes: true,
            success_url: `${origin}/app/hub?payment=success&pack=${packId}`,
            cancel_url: `${origin}/app/hub?payment=cancelled`,
            metadata: {
                userId: user.id,
                packId,
                isAnnual: isAnnual ? 'true' : 'false',
                userEmail: user.email ?? '',
                adConsent: req.cookies.get('zanmi_ad_consent')?.value === '1' ? '1' : '0',
            },
        };

        // If promotion is active (user entered/granted a valid promo) and no pre-discounted price ID override is configured, attach 25OFF or 15OFF coupon
        const hasDiscountPriceConfigured = process.env.STRIPE_PRICE_SOULMATE_DISCOUNT || process.env.STRIPE_PRICE_ZANMI_PLUS_DISCOUNT;
        if (isDiscount && !hasDiscountPriceConfigured) {
            try {
                const targetCouponId = code.includes('25') ? '25OFF' : '15OFF';
                const couponName = targetCouponId === '25OFF' ? '25% Off Win-Back Special' : '15% Off Welcome Special';
                const percentOff = targetCouponId === '25OFF' ? 25 : 15;

                let couponId = targetCouponId;
                try {
                    await stripe.coupons.retrieve(couponId);
                } catch {
                    const newCoupon = await stripe.coupons.create({
                        id: targetCouponId,
                        name: couponName,
                        percent_off: percentOff,
                        duration: 'forever',
                    });
                    couponId = newCoupon.id;
                }
                sessionPayload.discounts = [{ coupon: couponId }];
                delete sessionPayload.allow_promotion_codes;
            } catch (couponErr: any) {
                console.warn('[Stripe Checkout] Notice when applying coupon:', couponErr?.message);
            }
        }

        // Black Friday: 10% off the first year of the annual plan, until the end of Dec 4 2026 (Pacific).
        // The coupon is attached only when the annual price is the one being bought, so it can never touch monthly,
        // and it has duration "once", so the renewal goes back to the regular $99/year.
        if (isBlackFridayCode && mode === 'subscription') {
            if (blackFridayApplies({ code, isAnnual })) {
                try {
                    try {
                        await stripe.coupons.retrieve(BLACK_FRIDAY_COUPON_ID);
                    } catch {
                        await stripe.coupons.create({
                            id: BLACK_FRIDAY_COUPON_ID,
                            name: 'Black Friday 2026: 10% off your first year',
                            percent_off: BLACK_FRIDAY_PERCENT_OFF,
                            duration: 'once',
                            redeem_by: blackFridayEndsAtUnix(),
                        });
                    }
                    sessionPayload.discounts = [{ coupon: BLACK_FRIDAY_COUPON_ID }];
                    sessionPayload.metadata.discountCode = BLACK_FRIDAY_CODE;
                    delete sessionPayload.allow_promotion_codes;
                } catch (bfErr: any) {
                    // Do not quietly charge full price after promising a discount.
                    console.error('[Stripe Checkout] Black Friday coupon failed:', bfErr?.message);
                    return NextResponse.json({ error: 'The Black Friday offer could not be applied right now. Please try again in a moment.' }, { status: 503 });
                }
            } else {
                // Monthly plan or after the end date: no discount, the user pays the regular price.
                console.log('[Stripe Checkout] BF10 ignored (annual only, ends Dec 4 2026 11:59 PM PT)');
            }
        }

        // Referred friends pay full price: the referral only rewards the person who invited them (see lib/referrals.ts),
        // so other codes such as Black Friday keep working for them.

        // Pass customer ID so logged-in Stripe users get instant 1-click checkout with saved cards / Link
        if (customerId) {
            sessionPayload.customer = customerId;
            sessionPayload.customer_update = {
                name: 'auto',
                address: 'auto',
            };
        } else if (user.email) {
            sessionPayload.customer_email = user.email;
        }

        if (mode === 'subscription') {
            sessionPayload.subscription_data = {
                metadata: {
                    userId: user.id,
                    packId,
                    isAnnual: isAnnual ? 'true' : 'false',
                    billing_interval: isAnnual ? 'year' : 'month',
                    monthly_rate: '9.99',
                },
            };
        }

        if (sessionPayload.discounts && sessionPayload.discounts.length > 0) {
            delete sessionPayload.allow_promotion_codes;
        }

        const session = await stripe.checkout.sessions.create(sessionPayload);
        return NextResponse.json({ url: session.url });

    } catch (err: any) {
        console.error('[Stripe Checkout Error]:', err.message || err);
        return NextResponse.json({ error: err.message || 'Payment initiation failed' }, { status: 500 });
    }
}
