import { sql } from '@/lib/db';
import { resolveCompanionIdForWrite } from '@/lib/active-companion';
import { sanitizeMediaUrl } from '@/lib/utils/media';

/**
 * Copies a provider video URL into the media table so the link never expires,
 * returning the app-hosted URL (/api/media/:id). Falls back to the original URL.
 */
export async function persistVideoUrl(videoUrl: string, userId: string | null): Promise<string> {
    try {
        let vidBuffer: Buffer;
        if (videoUrl.startsWith('data:video/')) {
            vidBuffer = Buffer.from(videoUrl.replace(/^data:video\/[a-z0-9]+;base64,/, ''), 'base64');
        } else {
            const res = await fetch(videoUrl);
            if (!res.ok) throw new Error(`download HTTP ${res.status}`);
            vidBuffer = Buffer.from(await res.arrayBuffer());
        }
        const fileName = `videos/vid_${Date.now()}.mp4`;
        const rows = await sql`
            INSERT INTO media (filename, content_type, data, user_id, partner_id)
            VALUES (${fileName}, 'video/mp4', ${vidBuffer}, ${userId}, ${await resolveCompanionIdForWrite(userId)})
            RETURNING id
        `;
        const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || '';
        return `${siteUrl}/api/media/${rows[0].id}`;
    } catch (err: any) {
        console.warn('[Video Storage] Could not copy video into media table, using provider URL:', err?.message);
        return sanitizeMediaUrl(videoUrl);
    }
}
