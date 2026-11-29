import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const token = searchParams.get('token');

        if (!token) {
            return new Response('Verification token is missing.', { status: 400 });
        }

        // Find user by verification token
        const rows = await sql`
            SELECT id, email FROM users 
            WHERE verification_token = ${token} 
            LIMIT 1
        `;
        const user = rows[0];

        if (!user) {
            return new Response('Invalid or expired verification token.', { status: 400 });
        }

        // Verify user and clear token
        await sql`
            UPDATE users 
            SET email_verified = true, verification_token = NULL 
            WHERE id = ${user.id}
        `;

        try {
            const { sendSentinelEmail } = await import('@/lib/email-sentinel');
            await sendSentinelEmail({
                subject: `New User Verified: ${user.email}`,
                html: `
                    <div style="background-color: #0d0a0b; color: #f2f0f0; font-family: sans-serif; padding: 45px; border-radius: 16px; border: 1px solid #10b981;">
                        <h2 style="color: #10b981; margin-top: 0;">👤 New User Account Verified</h2>
                        <p>A new user has successfully completed email verification.</p>
                        <hr style="border-color: rgba(255,255,255,0.05); margin: 20px 0;" />
                        <p><strong>Email Address:</strong> <code style="background: rgba(255,255,255,0.05); padding: 2px 6px; border-radius: 4px;">${user.email}</code></p>
                        <p><strong>User ID:</strong> <code style="background: rgba(255,255,255,0.05); padding: 2px 6px; border-radius: 4px;">${user.id}</code></p>
                        <p style="font-size: 11px; color: #7f7a7c; margin-top: 30px;">Zanmi Sentinel Dispatcher</p>
                    </div>
                `
            });
        } catch (sentinelErr) {
            console.error('[Verify Email] Failed to notify sentinel:', sentinelErr);
        }

        try {
            const { sendEmail } = await import('@/lib/email');
            const { getWelcomeEmailHtml } = await import('@/lib/email-template');
            await sendEmail({
                to: user.email,
                subject: 'Welcome to Zanmi — User Manual & Guide Included',
                html: getWelcomeEmailHtml()
            });
        } catch (welcomeErr) {
            console.error('[Verify Email] Failed to send welcome manual email:', welcomeErr);
        }

        const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
        return NextResponse.redirect(`${siteUrl}/auth/login?verified=true&email=${encodeURIComponent(user.email)}`);
    } catch (err) {
        console.error('[Verify Email Error]', err);
        return new Response('An unexpected error occurred.', { status: 500 });
    }
}
