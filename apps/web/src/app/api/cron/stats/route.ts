import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { requireCronAuth } from '@/lib/cron-auth';

export async function GET(request: Request) {
    const denied = requireCronAuth(request);
    if (denied) return denied;
    try {
        // Aggregate text, image, and video counts for all messages for each user, regardless of role.
        // Image message: metadata->>'imageUrl' is not null
        // Video message: metadata->>'videoUrl' is not null
        // Text message: neither is present
        // mc:user-wide: per-account usage stats across all companions
        await sql`
            WITH stats AS (
                SELECT user_id,
                       SUM(CASE WHEN metadata->>'imageUrl' IS NULL AND metadata->>'videoUrl' IS NULL THEN 1 ELSE 0 END) as text_count,
                       SUM(CASE WHEN metadata->>'imageUrl' IS NOT NULL THEN 1 ELSE 0 END) as image_count,
                       SUM(CASE WHEN metadata->>'videoUrl' IS NOT NULL THEN 1 ELSE 0 END) as video_count
                FROM messages
                GROUP BY user_id
            )
            UPDATE users
            SET text_message_count = stats.text_count,
                image_message_count = stats.image_count,
                video_message_count = stats.video_count
            FROM stats
            WHERE users.id = stats.user_id;
        `;
        
        // Also refresh image-engine credit status so a daily cron still runs even
        // if /api/cron/image-credits is not scheduled on this host.
        let credits: { probedAt?: string } = {};
        try {
            const { refreshImageProviderCredits } = await import('@/lib/image-provider-credits');
            credits = await refreshImageProviderCredits();
        } catch (creditErr: any) {
            console.warn('[Cron Stats] image credit probe skipped:', creditErr?.message);
        }

        return NextResponse.json({
            message: `Successfully processed message stats.`,
            imageCreditsProbedAt: credits.probedAt || null,
        });
    } catch (err: any) {
        console.error('[Cron Stats Error]', err);
        return NextResponse.json({ error: 'An unexpected error occurred.', details: err.message }, { status: 500 });
    }
}
