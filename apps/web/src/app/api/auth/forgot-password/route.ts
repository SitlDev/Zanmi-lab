import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { randomUUID } from 'crypto';
import { buildResetPasswordEmail } from '@/lib/emails/reset-password-email';
import { sendEmail } from '@/lib/email';

export async function POST(request: Request) {
    try {
        const { email } = await request.json();
        if (!email) {
            return NextResponse.json({ error: 'Email is required.' }, { status: 400 });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Check if user exists
        const rows = await sql`SELECT id, name FROM users WHERE email = ${normalizedEmail} LIMIT 1`;
        const user = rows[0];

        if (!user) {
            // Avoid enumerating users, return success even if email not found
            return NextResponse.json({ success: true, message: 'If the email exists, a password reset link has been sent.' });
        }

        const token = randomUUID();
        // Store reset token (using verification_token for dual purpose)
        await sql`
            UPDATE users
            SET verification_token = ${token}
            WHERE id = ${user.id}
        `;

        const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
        const resetUrl = `${siteUrl}/auth/reset-password?token=${token}`;

        const resetMail = buildResetPasswordEmail({ email: normalizedEmail, resetUrl });

        await sendEmail({
            from: 'Zanmi Support <support@zanmi.app>',
            to: normalizedEmail,
            subject: 'Reset your Zanmi password',
            html: resetMail.html,
        });

        return NextResponse.json({ success: true, message: 'Password reset link sent.' });
    } catch (err: any) {
        console.error('[Forgot Password Error]', err);
        return NextResponse.json({ error: 'An unexpected error occurred.' }, { status: 500 });
    }
}
