import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { isAdminRequest } from '@/lib/admin-session';
import { isValidPartnerId, repairCompanion, type PartnerRow } from '@/lib/repair-companion';
import { customAvatarMediaPrefix, mediaUrl } from '@/lib/custom-avatar';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * POST /api/admin/repair-companion  { "partnerId": "<uuid>", "force"?: boolean }
 * Admin only (ADMIN_EMAILS sign-in or signed admin session cookie). Touches only the given partner.
 */
export async function POST(req: Request) {
    if (!(await isAdminRequest())) {
        return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    let body: any = {};
    try { body = await req.json(); } catch { /* empty */ }
    if (!isValidPartnerId(body?.partnerId)) {
        return NextResponse.json({ success: false, error: 'partnerId (uuid) required' }, { status: 400 });
    }
    try {
        const result = await repairCompanion(body.partnerId, {
            async loadPartner(id) {
                const rows = await sql`
                    SELECT id, user_id, avatar_id, custom_avatar_url, character_sheet_url, face_closeup_url, locked_appearance
                    FROM partners WHERE id = ${id} LIMIT 1`;
                return (rows[0] as PartnerRow) || null;
            },
            async newestCustomPortraitUrl(userId) {
                // mc:user-wide: admin repair of a given companion by filename
                const media = await sql`
                    SELECT id FROM media
                    WHERE user_id = ${userId} AND filename LIKE ${customAvatarMediaPrefix(userId) + '%'}
                    ORDER BY created_at DESC NULLS LAST LIMIT 1`;
                return media[0]?.id
                    ? mediaUrl(String(media[0].id), process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || '')
                    : null;
            },
            async setCustomAvatarUrl(id, url) {
                await sql`UPDATE partners SET custom_avatar_url = ${url}
                          WHERE id = ${id} AND (custom_avatar_url IS NULL OR btrim(custom_avatar_url) = '')`;
            },
            async generateSheet(input) {
                const { generateCharacterSheet } = await import('@/actions/character-sheet');
                return generateCharacterSheet(input);
            },
        }, { force: body?.force === true });
        return NextResponse.json({ success: result.ok, ...result }, { status: result.status === 'not_found' ? 404 : 200 });
    } catch (err: any) {
        console.error('[repair-companion] failed:', err?.message);
        return NextResponse.json({ success: false, error: 'Repair failed (see server logs)' }, { status: 500 });
    }
}
