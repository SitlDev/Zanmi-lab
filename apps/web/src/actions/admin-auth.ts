"use server";

import { cookies } from 'next/headers';
import { timingSafeEqual } from 'crypto';
import {
    ADMIN_SESSION_COOKIE,
    ADMIN_SESSION_TTL_SECONDS,
    LEGACY_ADMIN_COOKIES,
    createAdminSessionToken,
} from '@/lib/admin-session';

function constantTimeCompare(a: string, b: string): boolean {
    if (!a || !b) return false;
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) {
        timingSafeEqual(bufA, bufA);
        return false;
    }
    return timingSafeEqual(bufA, bufB);
}

export async function loginAdmin(password: string) {
    const adminPassword = process.env.ADMIN_PASSWORD;
    
    if (!adminPassword) {
        console.error('[Admin Auth] ADMIN_PASSWORD env var is not set - failing closed');
        return { success: false, error: 'Admin authentication is not configured' };
    }
    
    if (!password || !constantTimeCompare(password, adminPassword)) {
        return { success: false, error: 'Incorrect password' };
    }

    const token = createAdminSessionToken();
    if (!token) {
        console.error('[Admin Auth] No admin session signing secret (ADMIN_SESSION_SECRET or AUTH_SECRET) - failing closed');
        return { success: false, error: 'Admin authentication is not configured' };
    }
    
    const cookieStore = await cookies();
    cookieStore.set(ADMIN_SESSION_COOKIE, token, {
        httpOnly: true,
        secure: true,
        sameSite: 'strict',
        maxAge: ADMIN_SESSION_TTL_SECONDS,
        path: '/',
    });
    // Clear legacy cookies (one of them used to hold the raw admin password).
    for (const name of LEGACY_ADMIN_COOKIES) {
        cookieStore.delete(name);
    }
    
    return { success: true };
}
