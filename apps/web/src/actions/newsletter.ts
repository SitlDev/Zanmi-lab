"use server";

import { sql } from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { getAuthUser } from '@/lib/session';

export async function subscribeToNewsletter(email: string, source: string = 'footer') {
    try {
        // Check if subscription already exists
        const existingRows = await sql`
            SELECT id, status FROM newsletter_subscriptions
            WHERE email = ${email} LIMIT 1
        `;
        const existing = existingRows[0] || null;
            
        if (existing) {
            if (existing.status === 'active') {
                return { success: true, message: "Your presence is already recorded in the Circle." };
            }
            
            // Re-activate
            await sql`
                UPDATE newsletter_subscriptions
                SET status = 'active', source = ${source}
                WHERE id = ${existing.id}
            `;
                
            return { success: true, message: "Welcome back to the Inner Circle." };
        }
        
        const user = await getAuthUser();
        
        await sql`
            INSERT INTO newsletter_subscriptions (email, user_id, source, status)
            VALUES (${email}, ${user?.id || null}, ${source}, 'active')
        `;
            
        revalidatePath('/'); // Global footer usually
        return { success: true, message: "Welcome to the Inner Circle. Your connection is now eternal." };
    } catch (err: any) {
        return { success: false, error: err.message };
    }
}

export async function unsubscribeFromNewsletter(email: string) {
    try {
        await sql`
            UPDATE newsletter_subscriptions
            SET status = 'unsubscribed'
            WHERE email = ${email}
        `;
        return { success: true };
    } catch (err: any) {
        return { success: false, error: err.message };
    }
}
