'use server';

import { sql } from '@/lib/db';
import { getAuthUser } from '@/lib/session';

export async function submitUserFeedback(comment: string, category: string = 'general') {
    if (!comment || !comment.trim()) {
        return { success: false, error: 'Feedback message cannot be empty.' };
    }

    try {
        const user = await getAuthUser();
        const userId = user?.id || null;
        const email = user?.email || 'anonymous@zanmi.app';
        const formattedComment = `[Category: ${category.toUpperCase()}] ${comment.trim()}`;

        await sql`
            INSERT INTO bug_reports (user_id, email, comment, created_at, acknowledged)
            VALUES (${userId}, ${email}, ${formattedComment}, now(), false)
        `;

        return { success: true };
    } catch (error: any) {
        console.error('[Feedback Action] Error submitting feedback:', error);
        return { success: false, error: error.message || 'Failed to submit feedback.' };
    }
}

export async function submitToySuggestion(toyName: string, toyBrand?: string, userEmail?: string) {
    if (!toyName || !toyName.trim()) {
        return { success: false, error: 'Please enter a toy name or model.' };
    }

    try {
        const user = await getAuthUser();
        const userId = user?.id || null;
        const email = userEmail?.trim() || user?.email || 'anonymous@zanmi.app';
        const brand = toyBrand?.trim() || 'Generic / Other';
        const model = toyName.trim();
        const formattedComment = `[TOY SUGGESTION] Brand: ${brand} | Model: ${model} | Notify Email: ${email}`;

        // Ensure toy_suggestions table exists
        await sql`
            CREATE TABLE IF NOT EXISTS toy_suggestions (
                id SERIAL PRIMARY KEY,
                user_id TEXT,
                email TEXT NOT NULL,
                toy_name TEXT NOT NULL,
                toy_brand TEXT,
                status TEXT DEFAULT 'pending',
                notified BOOLEAN DEFAULT false,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
            )
        `;

        await sql`
            INSERT INTO toy_suggestions (user_id, email, toy_name, toy_brand, status, notified, created_at)
            VALUES (${userId}, ${email}, ${model}, ${brand}, 'pending', false, now())
        `;

        // Also record in bug_reports for unified admin feedback panel visibility
        await sql`
            INSERT INTO bug_reports (user_id, email, comment, created_at, acknowledged)
            VALUES (${userId}, ${email}, ${formattedComment}, now(), false)
        `;

        return { success: true };
    } catch (error: any) {
        console.error('[Toy Suggestion] Error saving toy suggestion:', error);
        return { success: false, error: error.message || 'Failed to submit toy suggestion.' };
    }
}
