"use server";

import { sql } from '@/lib/db';
import { getAuthUser } from '@/lib/session';
import { companionLimitMessage, parseCharacterCard } from '@/lib/character-card-import';
import { activePartnerIdSql } from '@/lib/active-companion';

export type ImportCardResult =
    | { success: true; partnerId: string; name: string; loreSaved: number; loreFailed: boolean }
    | { success: false; code: 'unauthorized' | 'invalid_card' | 'companion_limit' | 'failed'; error: string };

/**
 * Import a character card as a NEW companion through the normal creation path (manifestPartner).
 * Never touches an existing companion: at the per-plan companion limit it returns a clear message instead.
 */
export async function importCharacterCardAsNewCompanion(cardJson: any): Promise<ImportCardResult> {
    const user = await getAuthUser();
    if (!user) return { success: false, code: 'unauthorized', error: 'Please sign in again to import a card.' };

    let card;
    try {
        card = parseCharacterCard(cardJson);
    } catch (e: any) {
        return { success: false, code: 'invalid_card', error: e?.message || 'Invalid SillyTavern format.' };
    }

    try {
        const partnerRows = await sql`SELECT id, name FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} LIMIT 1`;
        const { companionLimitForUser } = await import('@/actions/companions');
        const { limit, count } = await companionLimitForUser(user.id);
        if (count >= limit) {
            return { success: false, code: 'companion_limit', error: companionLimitMessage(partnerRows[0]?.name, limit) };
        }

        const { manifestPartner } = await import('@/actions/relationship');
        const created: any = await manifestPartner({
            name: card.name,
            age: card.age,
            avatarId: '',
            avatarGender: 'f',
            temperament: 'Warm',
            humor: 'Playful',
            communication: 'Direct',
            loveLanguage: 'Quality Time',
            culture: 'Urban/Modern',
            style: 'Casual',
            lifeStory: card.lifeStory || undefined,
            familyHistory: card.familyHistory || undefined,
            createOnly: true,
        } as any);
        if (!created?.success || !created.partnerId) {
            if (created?.code === 'companion_limit') {
                return { success: false, code: 'companion_limit', error: companionLimitMessage(partnerRows[0]?.name, limit) };
            }
            return { success: false, code: 'failed', error: created?.error || 'Could not create the companion.' };
        }

        // Scenario goes into the new companion's memory summary.
        if (card.scenario) {
            await sql`UPDATE partners SET memory_summary = ${card.scenario} WHERE id = ${created.partnerId} AND user_id = ${user.id}`
                .catch((e: any) => console.warn('[importCharacterCard] memory_summary not saved:', e?.message));
        }

        // Lorebook onto the new companion (manifestPartner made it the active one, so lore is scoped to it).
        let loreSaved = 0;
        let loreFailed = false;
        if (card.lore.length) {
            const { saveLoreEntries } = await import('@/actions/persistence');
            const res = await saveLoreEntries(card.lore);
            loreSaved = res.saved?.length || 0;
            loreFailed = !res.success;
        }

        return { success: true, partnerId: String(created.partnerId), name: card.name, loreSaved, loreFailed };
    } catch (e: any) {
        console.error('[importCharacterCard] failed:', e?.message);
        return { success: false, code: 'failed', error: 'Could not import this card. Please try again.' };
    }
}
