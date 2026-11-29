import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import Credentials from 'next-auth/providers/credentials';
import { sql } from '@/lib/db';
import bcrypt from 'bcryptjs';
import { BOT_NOISE_TAG, isNextAuthBotNoise } from '@/lib/bot-noise';

export const { handlers, auth, signIn, signOut } = NextAuth({
    secret: process.env.AUTH_SECRET,
    trustHost: true,

    logger: {
        error(code, ...message) {
            if (isNextAuthBotNoise(code)) {
                // Hand-crafted /api/auth URLs (no/unknown provider): not a real login failure.
                console.warn(BOT_NOISE_TAG, 'NextAuth', (code as any)?.type, String((code as any)?.message || '').slice(0, 160));
                return;
            }
            console.error('[NextAuth Error]', code, ...message);
        },
        warn(code, ...message) {
            console.warn('[NextAuth Warn]', code, ...message);
        },
    },
    providers: [
        Google({
            clientId:     process.env.AUTH_GOOGLE_ID || process.env.GOOGLE_CLIENT_ID || process.env.GOOGLE_ID || '',
            clientSecret: process.env.AUTH_GOOGLE_SECRET || process.env.GOOGLE_CLIENT_SECRET || process.env.GOOGLE_SECRET || '',
            checks: ['state'],
            authorization: {
                params: {
                    prompt: "select_account",
                    access_type: "offline",
                    response_type: "code"
                }
            }
        }),
        Credentials({
            credentials: {
                email:    { label: 'Email',    type: 'email' },
                password: { label: 'Password', type: 'password' },
            },
            async authorize(credentials) {
                if (!credentials?.email || !credentials?.password) return null;
                const email = (credentials.email as string).trim().toLowerCase();
                const rows = await sql`SELECT * FROM users WHERE email = ${email} LIMIT 1`;
                const user = rows[0];
                if (!user || !user.password_hash) return null;
                if (!user.email_verified) {
                    console.warn('[NextAuth] Credentials login blocked: Email not verified for', email);
                    return null;
                }
                const valid = await bcrypt.compare(credentials.password as string, user.password_hash);
                if (!valid) return null;
                return { id: user.id, email: user.email, name: user.name || user.email };
            },
        }),
    ],
    session: { strategy: 'jwt' },
    callbacks: {
        async signIn({ user }) {
            try {
                if (!user.email) return false;
                const email = user.email.trim().toLowerCase();
                // Derive a first name from Google display name (e.g. "Ana Ciusss" → "Ana")
                const displayName = user.name ? user.name.split(' ')[0] : null;

                // Read attribution and session cookies if available
                let attributionData: any = null;
                let sessionId: string | null = null;
                let referralCode: string | null = null;
                try {
                    const { cookies } = await import('next/headers');
                    const c = await cookies();
                    sessionId = c.get('zanmi_vid')?.value || null;
                    referralCode = c.get('zanmi_ref')?.value || null;
                    const attrCookie = c.get('zanmi_attribution')?.value;
                    if (attrCookie) {
                        attributionData = JSON.parse(decodeURIComponent(attrCookie));
                    }
                } catch (cookieErr) {
                    console.warn('[Auth] Cookie read warning in signIn:', cookieErr);
                }

                const existing = await sql`SELECT id, name, metadata FROM users WHERE email = ${email} LIMIT 1`;
                let id: string = user.id || crypto.randomUUID();
                if (existing.length === 0) {
                    const initialMeta: any = {};
                    if (attributionData) {
                        initialMeta.origin_source = attributionData.source || attributionData.utm_source || (attributionData.referrer ? `Referral: ${attributionData.referrer}` : 'Direct / Organic');
                        initialMeta.origin_campaign = attributionData.utm_campaign || attributionData.campaign || null;
                        initialMeta.origin_medium = attributionData.utm_medium || attributionData.medium || null;
                        initialMeta.origin_referrer = attributionData.referrer || null;
                        initialMeta.origin_landing_path = attributionData.path || null;
                        initialMeta.initial_visit = attributionData;
                    }
                    if (sessionId) {
                        initialMeta.initial_session_id = sessionId;
                    }

                    // age_verified stays false: new users confirm their DOB (25+) in the in-app AgeGate (server-checked).
                    await sql`
                        INSERT INTO users (id, email, name, plan_id, credits, email_verified, age_verified, age_verified_at, metadata)
                        VALUES (${id}, ${email}, ${displayName}, 'signal', 999999, true, false, NULL, ${JSON.stringify(initialMeta)}::jsonb)
                        ON CONFLICT (email) DO NOTHING
                    `;

                    // Link prior anonymous visits with this session ID to the newly created user ID
                    if (sessionId) {
                        sql`UPDATE site_visits SET user_id = ${id}::uuid WHERE session_id = ${sessionId} AND user_id IS NULL`.catch(() => {});
                    }

                    // Referral: record who invited this new account (never throws, only for brand-new accounts)
                    if (referralCode) {
                        const { attachReferralToNewUser } = await import('@/lib/referrals');
                        await attachReferralToNewUser(id, email, referralCode);
                    }

                    // Send welcome email asynchronously for social signups
                    import('@/lib/emails/welcome-email').then(({ sendWelcomeEmail }) => {
                        sendWelcomeEmail(email, displayName || undefined).catch(err => {
                            console.error('[Google Signup Email Async Error]', err);
                        });
                    });

                    // Notify admin
                    import('@/lib/email-sentinel').then(({ sendSentinelEmail }) => {
                        sendSentinelEmail({
                            subject: `New Account Created (Google OAuth): ${email}`,
                            html: `<p>A new account was created with email: <strong>${email}</strong> via Google OAuth.</p>`
                        }).catch(console.error);
                    });
                } else {
                    id = existing[0].id;
                    let metaObj = existing[0].metadata || {};
                    if (typeof metaObj === 'string') {
                        try { metaObj = JSON.parse(metaObj); } catch { metaObj = {}; }
                    }
                    if (Array.isArray(metaObj)) metaObj = {};

                    let metaNeedsUpdate = false;
                    if (!metaObj.origin_source && attributionData) {
                        metaObj.origin_source = attributionData.source || attributionData.utm_source || (attributionData.referrer ? `Referral: ${attributionData.referrer}` : null);
                        metaObj.origin_campaign = attributionData.utm_campaign || attributionData.campaign || null;
                        metaObj.origin_medium = attributionData.utm_medium || attributionData.medium || null;
                        metaObj.origin_referrer = attributionData.referrer || null;
                        metaObj.origin_landing_path = attributionData.path || null;
                        metaObj.initial_visit = attributionData;
                        metaNeedsUpdate = true;
                    }

                    if (sessionId) {
                        sql`UPDATE site_visits SET user_id = ${id}::uuid WHERE session_id = ${sessionId} AND user_id IS NULL`.catch(() => {});
                    }

                    // Only fill in name if the user hasn't set one yet
                    if (!existing[0].name && displayName) {
                        const targetName = displayName || '';
                        if (metaNeedsUpdate) {
                            await sql`UPDATE users SET email_verified = true, name = ${targetName}, metadata = ${JSON.stringify(metaObj)}::jsonb WHERE id = ${id}`;
                        } else {
                            await sql`UPDATE users SET email_verified = true, name = ${targetName} WHERE id = ${id}`;
                        }
                    } else {
                        if (metaNeedsUpdate) {
                            await sql`UPDATE users SET email_verified = true, metadata = ${JSON.stringify(metaObj)}::jsonb WHERE id = ${id}`;
                        } else {
                            await sql`UPDATE users SET email_verified = true WHERE id = ${id}`;
                        }
                    }
                }
                return true;
            } catch (err: any) {
                console.error('[Auth] signIn callback error:', err?.message);
                throw err;
            }
        },

        async jwt({ token, user, account }) {
            try {
                // ── Initial sign-in: user object is present ──────────────────
                if (user?.email) {
                    token.email = user.email.trim().toLowerCase();
                    if (account?.provider === 'google') {
                        const existing = await sql`SELECT id FROM users WHERE email = ${token.email} LIMIT 1`;
                        if (existing.length > 0) token.userId = existing[0].id;
                    } else if (user.id) {
                        token.userId = user.id;
                    }
                }

                // ── Self-healing: on every refresh, ensure userId is a valid
                // Neon UUID (36 chars with dashes). Google OAuth sometimes stores
                // the numeric sub ID (e.g. "10825...") which breaks all DB lookups.
                const storedId = token.userId as string | undefined;
                const isUUID = storedId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(storedId);
                if (!isUUID && token.email) {
                    const emailLower = (token.email as string).trim().toLowerCase();
                    const existing = await sql`SELECT id FROM users WHERE email = ${emailLower} LIMIT 1`;
                    if (existing.length > 0) {
                        token.userId = existing[0].id;
                        console.log(`[Auth] Healed JWT userId for ${emailLower} → ${existing[0].id}`);
                    }
                }

                // ── Populate registration timestamp for grandfathering checks ──
                if (!token.createdAt && token.userId) {
                    const existing = await sql`SELECT created_at FROM users WHERE id = ${token.userId as string} LIMIT 1`;
                    if (existing.length > 0 && existing[0].created_at) {
                        token.createdAt = new Date(existing[0].created_at).toISOString();
                    }
                }

                return token;
            } catch (err: any) {
                console.error('[Auth] jwt callback error:', err?.message);
                throw err;
            }
        },
        session({ session, token }) {
            if (token.userId) session.user.id    = token.userId as string;
            if (token.email)  session.user.email = token.email  as string;
            if (token.createdAt) (session.user as any).created_at = token.createdAt as string;
            return session;
        },
    },
    pages: {
        signIn: '/auth/login',
        error:  '/auth/login',
    },
});
