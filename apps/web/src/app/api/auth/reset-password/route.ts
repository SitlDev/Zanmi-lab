import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import bcrypt from 'bcryptjs';

export async function POST(request: Request) {
    try {
        const { token, password } = await request.json();

        if (!token || !password) {
            return NextResponse.json({ error: 'Token and new password are required.' }, { status: 400 });
        }

        if (password.length < 8) {
            return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400 });
        }

        // Find user by verification token
        const rows = await sql`
            SELECT id FROM users 
            WHERE verification_token = ${token} 
            LIMIT 1
        `;
        const user = rows[0];

        if (!user) {
            return NextResponse.json({ error: 'Invalid or expired reset token.' }, { status: 400 });
        }

        // Hash new password and clear token
        const passwordHash = await bcrypt.hash(password, 12);
        await sql`
            UPDATE users 
            SET password_hash = ${passwordHash}, verification_token = NULL 
            WHERE id = ${user.id}
        `;

        return NextResponse.json({ success: true, message: 'Password has been reset successfully.' });
    } catch (err: any) {
        console.error('[Reset Password API Error]', err);
        return NextResponse.json({ error: 'An unexpected error occurred.' }, { status: 500 });
    }
}
