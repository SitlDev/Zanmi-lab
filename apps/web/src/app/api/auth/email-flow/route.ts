import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { sql } from '@/lib/db'; // Re-trigger clean rebuild build
import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { getEmailHtml } from '@/lib/email-template';
import { sendEmail } from '@/lib/email';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SYMBOL_REGEX = /[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/;

// Helper to auto-ensure verification_token column exists in DB schema if missing
async function ensureVerificationTokenColumn() {
    try {
        await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_token text`;
    } catch (err) {
        // Safe to ignore if permissions or DDL locked
    }
}

export async function POST(request: Request) {
    try {
        await ensureVerificationTokenColumn();

        const body = await request.json();
        const { action, email, password, code } = body;

        if (!email) {
            return NextResponse.json({ error: 'Username / Email is required.' }, { status: 400 });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // ── 0. Handle 6-Digit Email Code Verification Action ────────────────────────
        if (action === 'verify_code') {
            if (!code || typeof code !== 'string' || code.trim().length !== 6) {
                return NextResponse.json({ error: 'Please enter a valid 6-digit confirmation code.' }, { status: 400 });
            }

            const cleanCode = code.trim();
            let rows: any[] = [];
            try {
                rows = await sql`SELECT id, email_verified, verification_token, metadata FROM users WHERE email = ${normalizedEmail} LIMIT 1`;
            } catch {
                rows = await sql`SELECT id, email_verified, metadata FROM users WHERE email = ${normalizedEmail} LIMIT 1`;
            }
            const user = rows[0];

            if (!user) {
                return NextResponse.json({ error: 'Account not found for this email address.' }, { status: 404 });
            }

            const storedCode = user.verification_token || user.metadata?.confirmation_code;
            const expiresAt = user.metadata?.confirmation_expires;

            if (expiresAt && Number(expiresAt) < Date.now()) {
                return NextResponse.json({ error: 'Confirmation code has expired. Please request a new code.' }, { status: 400 });
            }

            if (!storedCode || storedCode !== cleanCode) {
                return NextResponse.json({ error: 'Invalid 6-digit confirmation code. Please check your email and try again.' }, { status: 400 });
            }

            // Safely prepare updated metadata in JS to prevent Postgres 'cannot set path in scalar' errors
            let meta = user.metadata;
            if (typeof meta === 'string') {
                try { meta = JSON.parse(meta); } catch { meta = {}; }
            }
            meta = (meta && typeof meta === 'object' && !Array.isArray(meta)) ? meta : {};

            delete meta.confirmation_code;
            delete meta.confirmation_expires;
            meta.email_activated_at = new Date().toISOString();

            // If user doesn't have origin attribution yet, read from cookies
            try {
                const cookieStore = await cookies();
                const rawAttribution = cookieStore.get('zanmi_attribution')?.value;
                const vidCookie = cookieStore.get('zanmi_vid')?.value;
                if (!meta.origin_source && rawAttribution) {
                    const attr = JSON.parse(decodeURIComponent(rawAttribution));
                    meta.origin_source = attr.source || attr.utm_source || (attr.referrer ? `Referral: ${attr.referrer}` : 'Direct / Organic');
                    meta.origin_campaign = attr.utm_campaign || attr.campaign || null;
                    meta.origin_medium = attr.utm_medium || attr.medium || null;
                    meta.origin_referrer = attr.referrer || null;
                    meta.origin_landing_path = attr.path || null;
                    meta.initial_visit = attr;
                }
                if (vidCookie) {
                    if (!meta.initial_session_id) meta.initial_session_id = vidCookie;
                    sql`UPDATE site_visits SET user_id = ${user.id}::uuid WHERE session_id = ${vidCookie} AND user_id IS NULL`.catch(() => {});
                }
            } catch {
                // Cookies optional
            }

            const metaJson = JSON.stringify(meta);

            // Activate user account
            try {
                await sql`
                    UPDATE users 
                    SET 
                        email_verified = true, 
                        verification_token = NULL,
                        metadata = ${metaJson}::jsonb
                    WHERE id = ${user.id}
                `;
            } catch {
                await sql`
                    UPDATE users 
                    SET 
                        email_verified = true, 
                        metadata = ${metaJson}::jsonb
                    WHERE id = ${user.id}
                `;
            }

            // Trigger welcome email informing user of activation and Zanmi+ pricing
            import('@/lib/emails/welcome-email').then(({ sendWelcomeEmail }) => {
                sendWelcomeEmail(normalizedEmail).catch(err => {
                    console.error('[Email Flow] Failed to send welcome email upon code confirmation:', err);
                });
            });

            return NextResponse.json({ 
                status: 'activated', 
                message: 'Account activated successfully! You can now log in.' 
            });
        }

        // ── 1. Username Email Format Validation ───────────────────────────────────
        if (!EMAIL_REGEX.test(normalizedEmail)) {
            return NextResponse.json({ 
                error: 'Username must be in a valid email format (e.g. name@example.com).' 
            }, { status: 400 });
        }

        if (!password) {
            return NextResponse.json({ error: 'Password is required.' }, { status: 400 });
        }

        // ── 2. Check if user exists ──────────────────────────────────────────────
        let rows: any[] = [];
        try {
            rows = await sql`SELECT id, password_hash, email_verified, verification_token, metadata FROM users WHERE email = ${normalizedEmail} LIMIT 1`;
        } catch {
            rows = await sql`SELECT id, password_hash, email_verified, metadata FROM users WHERE email = ${normalizedEmail} LIMIT 1`;
        }
        const existingUser = rows[0];

        if (existingUser) {
            // User exists: check if account was registered via Google OAuth
            if (!existingUser.password_hash) {
                return NextResponse.json({ 
                    error: 'This account was created using Google. Please log in with Google.' 
                }, { status: 400 });
            }

            const passwordMatch = await bcrypt.compare(password, existingUser.password_hash);
            if (!passwordMatch) {
                return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
            }

            // Check if email has been verified with 6-digit code
            if (!existingUser.email_verified) {
                // Generate a fresh 6-digit code and resend
                const resendCode = Math.floor(100000 + Math.random() * 900000).toString();
                const expiresAt = Date.now() + 15 * 60 * 1000;

                let existingMeta = existingUser.metadata;
                if (typeof existingMeta === 'string') {
                    try { existingMeta = JSON.parse(existingMeta); } catch { existingMeta = {}; }
                }
                existingMeta = (existingMeta && typeof existingMeta === 'object' && !Array.isArray(existingMeta)) ? existingMeta : {};
                existingMeta.confirmation_code = resendCode;
                existingMeta.confirmation_expires = expiresAt.toString();

                const resendMetaJson = JSON.stringify(existingMeta);

                try {
                    await sql`
                        UPDATE users 
                        SET 
                            verification_token = ${resendCode},
                            metadata = ${resendMetaJson}::jsonb
                        WHERE id = ${existingUser.id}
                    `;
                } catch {
                    await sql`
                        UPDATE users 
                        SET 
                            metadata = ${resendMetaJson}::jsonb
                        WHERE id = ${existingUser.id}
                    `;
                }

                // Resend verification code email
                import('@/lib/email').then(async ({ sendEmail }) => {
                    const { getEmailHtml } = await import('@/lib/email-template');
                    sendEmail({
                        from: 'Zanmi <hello@zanmi.app>',
                        to: normalizedEmail,
                        subject: `Your Zanmi Confirmation Code: ${resendCode}`,
                        html: getEmailHtml({
                            title: 'Activate Your Zanmi Account',
                            align: 'center',
                            body: `<div style="text-align: center;"><p style="text-align: center; margin-bottom: 16px;">Your 6-digit confirmation code is:</p><div style="text-align: center; margin: 20px 0;"><strong style="font-size: 32px; color: #c4626a; letter-spacing: 8px; display: inline-block; background: rgba(196,98,106,0.1); padding: 14px 28px; border-radius: 14px; border: 1px solid rgba(196,98,106,0.35); text-align: center; font-family: monospace;">${resendCode}</strong></div><p style="text-align: center; margin-top: 16px;">Enter this number in the app to activate your account. This code expires in 15 minutes.</p></div>`,
                            buttonUrl: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app'}/auth/login?email=${encodeURIComponent(normalizedEmail)}`,
                            buttonText: 'Activate Account'
                        })
                    }).catch(console.error);
                });

                return NextResponse.json({ 
                    status: 'confirmation_required', 
                    email: normalizedEmail,
                    error: 'Your email is not verified yet. A new 6-digit confirmation code has been sent to your inbox.' 
                }, { status: 403 });
            }

            return NextResponse.json({ status: 'login_ready' });
        } else {
            // ── 3. Sign Up / Registration Validations ───────────────────────────
            if (password.length < 8) {
                return NextResponse.json({ error: 'Password must be at least 8 characters long.' }, { status: 400 });
            }

            if (!SYMBOL_REGEX.test(password)) {
                return NextResponse.json({ 
                    error: 'Password must contain at least one symbol (e.g. !@#$%^&*).' 
                }, { status: 400 });
            }

            // Generate 6-digit Confirmation Code
            const confirmationCode = Math.floor(100000 + Math.random() * 900000).toString();
            const expiresAt = Date.now() + 15 * 60 * 1000;
            const passwordHash = await bcrypt.hash(password, 12);
            const userId = randomUUID();
            // Read attribution and session ID from cookies if present
            let attributionData: any = null;
            let sessionId: string | null = null;
            let referralCode: string | null = null;
            try {
                const cookieStore = await cookies();
                referralCode = cookieStore.get('zanmi_ref')?.value || null;
                const rawAttribution = cookieStore.get('zanmi_attribution')?.value;
                if (rawAttribution) {
                    attributionData = JSON.parse(decodeURIComponent(rawAttribution));
                }
                sessionId = cookieStore.get('zanmi_vid')?.value || null;
            } catch {
                // Cookies might not be readable in all environments
            }

            const initialMetadataObj: any = {
                confirmation_code: confirmationCode,
                confirmation_expires: expiresAt.toString(),
            };

            if (attributionData) {
                initialMetadataObj.origin_source = attributionData.source || attributionData.utm_source || (attributionData.referrer ? `Referral: ${attributionData.referrer}` : 'Direct / Organic');
                initialMetadataObj.origin_campaign = attributionData.utm_campaign || attributionData.campaign || null;
                initialMetadataObj.origin_medium = attributionData.utm_medium || attributionData.medium || null;
                initialMetadataObj.origin_referrer = attributionData.referrer || null;
                initialMetadataObj.origin_landing_path = attributionData.path || null;
                initialMetadataObj.initial_visit = attributionData;
            }
            if (sessionId) {
                initialMetadataObj.initial_session_id = sessionId;
            }

            const initialMetadata = JSON.stringify(initialMetadataObj);

            // Insert unverified user awaiting 6-digit code confirmation.
            // age_verified stays false: the user confirms their DOB (25+) in the in-app AgeGate (server-checked).
            try {
                await sql`
                    INSERT INTO users (id, email, password_hash, email_verified, verification_token, plan_id, credits, age_verified, age_verified_at, metadata)
                    VALUES (${userId}, ${normalizedEmail}, ${passwordHash}, false, ${confirmationCode}, 'signal', 50, false, NULL, ${initialMetadata}::jsonb)
                `;
            } catch (insertErr: any) {
                console.warn('[Email Flow] First insert fallback:', insertErr?.message);
                try {
                    await sql`
                        INSERT INTO users (id, email, password_hash, email_verified, verification_token, plan_id, credits, metadata)
                        VALUES (${userId}, ${normalizedEmail}, ${passwordHash}, false, ${confirmationCode}, 'signal', 50, ${initialMetadata}::jsonb)
                    `;
                } catch (secondErr: any) {
                    console.warn('[Email Flow] Metadata-only insert fallback:', secondErr?.message);
                    await sql`
                        INSERT INTO users (id, email, password_hash, email_verified, plan_id, credits, metadata)
                        VALUES (${userId}, ${normalizedEmail}, ${passwordHash}, false, 'signal', 50, ${initialMetadata}::jsonb)
                    `;
                }
            }

            // Referral: record who invited this new account (never throws)
            if (referralCode) {
                const { attachReferralToNewUser } = await import('@/lib/referrals');
                await attachReferralToNewUser(userId, normalizedEmail, referralCode);
            }

            // Link prior anonymous visits with this session ID to the newly registered user ID
            if (sessionId) {
                sql`UPDATE site_visits SET user_id = ${userId}::uuid WHERE session_id = ${sessionId} AND user_id IS NULL`.catch(() => {});
            }

            // Sentinel Admin notification
            import('@/lib/email-sentinel').then(({ sendSentinelEmail }) => {
                sendSentinelEmail({
                    subject: `New Account Pending Confirmation: ${normalizedEmail}`,
                    html: `<p>A new registration was created for: <strong>${normalizedEmail}</strong> (Confirmation Code: ${confirmationCode})</p>`
                }).catch(console.error);
            });

            // Send 6-Digit Confirmation Email
            import('@/lib/email').then(async ({ sendEmail }) => {
                const { getEmailHtml } = await import('@/lib/email-template');
                sendEmail({
                    from: 'Zanmi <hello@zanmi.app>',
                    to: normalizedEmail,
                    subject: `Your Zanmi Confirmation Code: ${confirmationCode}`,
                    html: getEmailHtml({
                        title: 'Activate Your Zanmi Account',
                        align: 'center',
                        body: `<div style="text-align: center;"><p style="text-align: center; margin-bottom: 16px;">Thank you for registering. Your 6-digit account confirmation code is:</p><div style="text-align: center; margin: 20px 0;"><strong style="font-size: 32px; color: #c4626a; letter-spacing: 8px; display: inline-block; background: rgba(196,98,106,0.1); padding: 14px 28px; border-radius: 14px; border: 1px solid rgba(196,98,106,0.35); text-align: center; font-family: monospace;">${confirmationCode}</strong></div><p style="text-align: center; margin-top: 16px;">Please enter this confirmation code on the activation screen. Code expires in 15 minutes.</p></div>`,
                        buttonUrl: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app'}/auth/login?email=${encodeURIComponent(normalizedEmail)}`,
                        buttonText: 'Enter Confirmation Code'
                    })
                }).catch(console.error);
            });

            return NextResponse.json({ 
                status: 'confirmation_required', 
                email: normalizedEmail,
                message: 'Registration successful! A 6-digit confirmation code has been sent to your email.' 
            });
        }
    } catch (err: any) {
        console.error('[Email Flow Error]', err);
        return NextResponse.json({ error: err?.message || 'An unexpected error occurred.' }, { status: 500 });
    }
}
