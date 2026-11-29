"use server";

import { sql } from '@/lib/db';
import { activePartnerIdSql } from '@/lib/active-companion';
import { getAuthUser } from '@/lib/session';
import {
    DIRECTIVES_MAX,
    EXAMPLES_MAX,
    normalizeGuidanceText,
    type CompanionGuidance,
} from '@/lib/companion-guidance';

/** Guidance for the user's active companion. Missing columns (un-migrated DB) read as empty. */
export async function loadCompanionGuidanceForUser(userId: string): Promise<CompanionGuidance> {
    try {
        const rows = await sql`
            SELECT directives, example_messages FROM partners
            WHERE user_id = ${userId} AND id = ${activePartnerIdSql(userId)}
            LIMIT 1`;
        return {
            directives: rows?.[0]?.directives || '',
            exampleMessages: rows?.[0]?.example_messages || '',
        };
    } catch (err: any) {
        if (err?.code !== '42703') console.warn('[guidance] load failed:', err?.code ?? err?.message);
        return { directives: '', exampleMessages: '' };
    }
}

export async function getCompanionGuidance(): Promise<CompanionGuidance & { success: boolean }> {
    const user = await getAuthUser();
    if (!user) return { success: false, directives: '', exampleMessages: '' };
    return { success: true, ...(await loadCompanionGuidanceForUser(user.id)) };
}

export async function saveCompanionGuidance(input: Partial<CompanionGuidance>): Promise<{ success: boolean; error?: string } & Partial<CompanionGuidance>> {
    const user = await getAuthUser();
    if (!user) return { success: false, error: 'Not signed in' };
    const directives = normalizeGuidanceText(input.directives ?? '', DIRECTIVES_MAX);
    const exampleMessages = normalizeGuidanceText(input.exampleMessages ?? '', EXAMPLES_MAX);
    try {
        const rows = await sql`
            UPDATE partners
               SET directives = ${directives || null},
                   example_messages = ${exampleMessages || null},
                   guidance_updated_at = NOW()
             WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)}
            RETURNING id`;
        if (!rows.length) return { success: false, error: 'No companion found' };
        return { success: true, directives, exampleMessages };
    } catch (err: any) {
        if (err?.code === '42703') return { success: false, error: 'Run migration 20261129_a_companion_guidance first.' };
        return { success: false, error: 'Could not save. Try again.' };
    }
}
