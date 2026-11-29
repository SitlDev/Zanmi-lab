/**
 * One-off admin repair for a single companion whose custom avatar never got saved
 * (pre-#76 onboarding bug). Pure logic + injected IO so it is unit-testable.
 *
 * Steps for ONE partner id:
 *  1. Load that partner row (never creates rows).
 *  2. If custom_avatar_url is empty, set it to the owner's newest saved custom portrait.
 *  3. If there is still no character sheet (or force), call generateCharacterSheet with customAvatarUrl
 *     (same path #76 added). Idempotent: an already-repaired partner is reported and left alone.
 */
import { isCustomAvatarId, pickCustomAvatarUrl } from './custom-avatar';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isValidPartnerId(id: unknown): id is string {
    return typeof id === 'string' && UUID_RE.test(id.trim());
}

export interface PartnerRow {
    id: string;
    user_id: string;
    avatar_id: string | null;
    custom_avatar_url: string | null;
    character_sheet_url: string | null;
    face_closeup_url: string | null;
    locked_appearance: string | null;
}

export interface PartnerSummary {
    avatarId: string | null;
    hasCustomAvatarUrl: boolean;
    customAvatarMediaId: string | null;
    hasCharacterSheet: boolean;
    hasFaceCloseup: boolean;
}

export function summarize(row: PartnerRow | null): PartnerSummary | null {
    if (!row) return null;
    const m = row.custom_avatar_url?.match(/\/api\/media\/([^/?#]+)/);
    return {
        avatarId: row.avatar_id,
        hasCustomAvatarUrl: !!row.custom_avatar_url?.trim(),
        customAvatarMediaId: m ? m[1] : null,
        hasCharacterSheet: !!row.character_sheet_url?.trim(),
        hasFaceCloseup: !!row.face_closeup_url?.trim(),
    };
}

export interface RepairDeps {
    loadPartner(partnerId: string): Promise<PartnerRow | null>;
    newestCustomPortraitUrl(userId: string): Promise<string | null>;
    setCustomAvatarUrl(partnerId: string, url: string): Promise<void>;
    generateSheet(input: { avatarId: string; partnerId: string; lockedAppearance?: string; customAvatarUrl: string }):
        Promise<{ success: boolean; error?: string; costUsd?: number; provider?: string }>;
}

export interface RepairResult {
    ok: boolean;
    status: 'not_found' | 'already_ok' | 'no_portrait' | 'repaired' | 'sheet_failed';
    partnerId: string;
    before: PartnerSummary | null;
    after: PartnerSummary | null;
    actions: string[];
    error?: string;
    costUsd?: number;
}

export async function repairCompanion(partnerId: string, deps: RepairDeps, opts: { force?: boolean } = {}): Promise<RepairResult> {
    const id = partnerId.trim();
    const row = await deps.loadPartner(id);
    const before = summarize(row);
    const actions: string[] = [];
    if (!row) return { ok: false, status: 'not_found', partnerId: id, before, after: null, actions };

    let url = row.custom_avatar_url?.trim() || null;
    if (!url && isCustomAvatarId(row.avatar_id)) {
        const latest = await deps.newestCustomPortraitUrl(row.user_id);
        url = pickCustomAvatarUrl({ avatarId: row.avatar_id, existing: null, latestStored: latest });
        if (url) {
            await deps.setCustomAvatarUrl(id, url);
            actions.push('set_custom_avatar_url');
        }
    }
    if (!url) {
        return { ok: false, status: 'no_portrait', partnerId: id, before, after: summarize(await deps.loadPartner(id)), actions, error: 'No custom avatar URL and no saved custom portrait for the owner' };
    }

    if (row.character_sheet_url?.trim() && row.face_closeup_url?.trim() && !opts.force) {
        return { ok: true, status: actions.length ? 'repaired' : 'already_ok', partnerId: id, before, after: summarize(await deps.loadPartner(id)), actions };
    }

    const res = await deps.generateSheet({
        avatarId: row.avatar_id || 'custom',
        partnerId: id,
        lockedAppearance: row.locked_appearance || undefined,
        customAvatarUrl: url,
    });
    actions.push(res.success ? 'generated_character_sheet' : 'character_sheet_failed');
    const after = summarize(await deps.loadPartner(id));
    return res.success
        ? { ok: true, status: 'repaired', partnerId: id, before, after, actions, costUsd: res.costUsd }
        : { ok: false, status: 'sheet_failed', partnerId: id, before, after, actions, error: res.error, costUsd: res.costUsd };
}
