"use server";

/**
 * Top 10 Character Sheet Backfill (One-Time Startup Job)
 * 
 * Generates character sheets for the top 10 most-used avatars that don't have one yet.
 * Runs exactly once across all replicas and restarts, guarded by a system_settings flag.
 * 
 * Usage metric: COUNT(DISTINCT user_id) per avatar_id from partners table
 * This represents how many unique users have chosen each avatar, which is the best
 * proxy for popularity/usage since it's unaffected by message volume per user.
 * 
 * Provider: Higgsfield (if HIGGSFIELD_API_KEY_ID/SECRET set) with fal.ai fallback.
 * Cost: real per-panel spend is recorded. Before each sheet, the job checks the
 * provider's estimate and stops if the next sheet would push it over the cap.
 * Hard cap: 10 avatars, TOP10_SHEETS_MAX_USD (default $0.60).
 * Skips avatar_id 'custom' and any avatar without an app-owned reference image.
 *
 * Flag: system_settings.key = 'backfill_top10_character_sheets_v3'
 * (v2 made 7/10; f_20s_3, f_20s_7, f_20s_13 timed out on fal cold start.
 * v3 only fills avatars with no sheet on ANY partner, cap $0.60.)
 * (v1 'backfill_top10_character_sheets_done' ran on 2026-10-16 and made 0 sheets
 * because avatar reference URLs pointed at .jpg files that don't exist.)
 * To re-run: DELETE FROM system_settings WHERE key = 'backfill_top10_character_sheets_v3';
 */

import { sql } from "@/lib/db";
import { generateCharacterSheet, estimateCharacterSheetCostUsd, isAnyCharacterSheetProviderConfigured } from "@/actions/character-sheet";
import { generateLockedAppearance, getAvatarImageUrl } from "@zanmi/core/constants/avatar-visuals";

const LOG_PREFIX = "[top10-sheets]";
const FLAG_KEY = "backfill_top10_character_sheets_v3";
const MAX_GENERATIONS = 10;
const MAX_COST = (() => {
    const v = parseFloat(process.env.TOP10_SHEETS_MAX_USD || '');
    return Number.isFinite(v) && v > 0 ? v : 0.60;
})();

interface AvatarUsage {
    avatar_id: string;
    usage_count: number;
    sample_partner_id: string;
    sample_name: string;
}

/**
 * Atomically claim the backfill flag.
 * Returns true if we successfully claimed it (we should run the job).
 * Returns false if someone else already claimed it (skip the job).
 */
async function tryClaimBackfillFlag(): Promise<boolean> {
    try {
        // Ensure system_settings table exists
        await sql`
            CREATE TABLE IF NOT EXISTS system_settings (
                key VARCHAR PRIMARY KEY,
                value JSONB NOT NULL
            )
        `;

        // Production system_settings only has (key, value) - it predates the migration
        // that adds description/updated_at - so write only those two columns.
        // Atomic insert - fails if key already exists
        const result = await sql`
            INSERT INTO system_settings (key, value)
            VALUES (
                ${FLAG_KEY},
                ${JSON.stringify({ claimed_at: new Date().toISOString(), status: 'running' })}::jsonb
            )
            ON CONFLICT (key) DO NOTHING
            RETURNING key
        `;

        // If we inserted a row, we claimed the flag
        return result.length > 0;
    } catch (err: any) {
        console.error(`${LOG_PREFIX} Error claiming flag:`, err?.message);
        return false;
    }
}

/**
 * Mark the backfill as complete with summary.
 */
async function markBackfillComplete(summary: { succeeded: number; failed: number; cost: number }): Promise<void> {
    try {
        await sql`
            UPDATE system_settings
            SET value = ${JSON.stringify({
                status: 'completed',
                completed_at: new Date().toISOString(),
                ...summary
            })}::jsonb
            WHERE key = ${FLAG_KEY}
        `;
    } catch (err: any) {
        console.error(`${LOG_PREFIX} Error marking complete:`, err?.message);
    }
}

/**
 * Get the top avatars by usage (distinct user count) that don't have character sheets.
 * 
 * Usage metric: COUNT(DISTINCT user_id) per avatar_id
 * This counts how many unique users have created companions with each avatar,
 * which is the most reliable measure of avatar popularity.
 */
async function getTopAvatarsWithoutSheets(limit: number): Promise<AvatarUsage[]> {
    try {
        // Rank ALL non-custom preset avatars by usage, take the top N, then keep only
        // those where no partner has a sheet yet (v3 fills gaps left by v2).
        const result = await sql`
            WITH ranked AS (
                SELECT
                    p.avatar_id,
                    COUNT(DISTINCT p.user_id) AS usage_count,
                    BOOL_OR(p.character_sheet_url IS NOT NULL) AS has_sheet,
                    (ARRAY_AGG(p.id) FILTER (WHERE p.character_sheet_url IS NULL))[1] AS sample_partner_id,
                    (ARRAY_AGG(p.name) FILTER (WHERE p.character_sheet_url IS NULL))[1] AS sample_name
                FROM public.partners p
                WHERE p.avatar_id IS NOT NULL
                  AND p.avatar_id != ''
                  AND p.avatar_id != 'custom'
                GROUP BY p.avatar_id
                ORDER BY COUNT(DISTINCT p.user_id) DESC
                LIMIT ${limit}
            )
            SELECT avatar_id, usage_count, sample_partner_id, sample_name
            FROM ranked
            WHERE has_sheet = false AND sample_partner_id IS NOT NULL
            ORDER BY usage_count DESC
        `;

        return result.map((row: any) => ({
            avatar_id: row.avatar_id,
            usage_count: parseInt(row.usage_count, 10),
            sample_partner_id: row.sample_partner_id,
            sample_name: row.sample_name || 'Unnamed',
        }));
    } catch (err: any) {
        console.error(`${LOG_PREFIX} Error fetching top avatars:`, err?.message);
        return [];
    }
}

/**
 * Run the top 10 character sheet backfill job.
 * 
 * This function:
 * 1. Atomically claims the flag (skip if already claimed)
 * 2. Fetches top 10 avatars by usage without character sheets
 * 3. Generates character sheets for each (max 10, $1.30 cap)
 * 4. Marks the flag as complete
 */
export async function runTop10CharacterSheetBackfill(): Promise<void> {
    console.log(`${LOG_PREFIX} Starting top 10 character sheet backfill check...`);

    if (!(await isAnyCharacterSheetProviderConfigured())) {
        console.log(`${LOG_PREFIX} No provider configured (HIGGSFIELD_API_KEY_ID/SECRET or FAL_KEY), skipping backfill`);
        return;
    }

    // Try to atomically claim the flag
    const claimed = await tryClaimBackfillFlag();
    if (!claimed) {
        console.log(`${LOG_PREFIX} Flag already claimed (job ran or is running), skipping`);
        return;
    }

    console.log(`${LOG_PREFIX} Flag claimed, starting backfill job`);

    // Get top avatars without character sheets
    // Over-fetch, then drop avatars with no app-owned reference image.
    const topAvatars = (await getTopAvatarsWithoutSheets(MAX_GENERATIONS))
        .filter(a => {
            if (getAvatarImageUrl(a.avatar_id)) return true;
            console.log(`${LOG_PREFIX} Skipping ${a.avatar_id}: no app-owned reference image`);
            return false;
        })
        .slice(0, MAX_GENERATIONS);
    
    if (topAvatars.length === 0) {
        console.log(`${LOG_PREFIX} No avatars need character sheets, marking complete`);
        await markBackfillComplete({ succeeded: 0, failed: 0, cost: 0 });
        return;
    }

    // Log the ranked list
    console.log(`${LOG_PREFIX} Top ${topAvatars.length} avatars by usage (distinct users):`);
    for (let i = 0; i < topAvatars.length; i++) {
        const a = topAvatars[i];
        console.log(`${LOG_PREFIX}   ${i + 1}. ${a.avatar_id} - ${a.usage_count} users (e.g. "${a.sample_name}")`);
    }

    // Process each avatar
    let succeeded = 0;
    let failed = 0;
    let totalCost = 0;
    const est = await estimateCharacterSheetCostUsd();
    let nextSheetEstimate = est.usd;
    console.log(`${LOG_PREFIX} Provider: ${est.provider}, est. $${est.usd.toFixed(3)}/sheet, cap $${MAX_COST.toFixed(2)}`);

    for (let i = 0; i < topAvatars.length && i < MAX_GENERATIONS; i++) {
        const avatar = topAvatars[i];
        const attemptNum = i + 1;
        
        if (totalCost + nextSheetEstimate > MAX_COST + 1e-9) {
            console.log(`${LOG_PREFIX} Next sheet (~$${nextSheetEstimate.toFixed(3)}) would exceed cap ($${totalCost.toFixed(3)} spent of $${MAX_COST.toFixed(2)}), stopping`);
            break;
        }

        console.log(`${LOG_PREFIX} [${attemptNum}/${MAX_GENERATIONS}] Generating sheet for ${avatar.avatar_id}...`);

        try {
            // Generate locked appearance for this avatar
            const lockedAppearance = generateLockedAppearance(avatar.avatar_id);
            
            const result = await generateCharacterSheet({
                avatarId: avatar.avatar_id,
                partnerId: avatar.sample_partner_id,
                lockedAppearance,
            });

            const sheetCost = result.costUsd ?? 0;
            totalCost += sheetCost;
            if (sheetCost > 0) nextSheetEstimate = Math.max(nextSheetEstimate, sheetCost);

            if (result.success) {
                succeeded++;
                console.log(`${LOG_PREFIX} [${attemptNum}/${MAX_GENERATIONS}] SUCCESS: ${avatar.avatar_id} via ${result.provider} ($${sheetCost.toFixed(3)}, running: $${totalCost.toFixed(3)})`);
            } else {
                failed++;
                console.log(`${LOG_PREFIX} [${attemptNum}/${MAX_GENERATIONS}] FAILED: ${avatar.avatar_id} - ${result.error} ($${sheetCost.toFixed(3)}, running: $${totalCost.toFixed(3)})`);
            }
        } catch (err: any) {
            failed++;
            totalCost += nextSheetEstimate; // unknown spend on exception: assume a full sheet
            console.log(`${LOG_PREFIX} [${attemptNum}/${MAX_GENERATIONS}] ERROR: ${avatar.avatar_id} - ${err?.message} (running cost: $${totalCost.toFixed(2)})`);
        }

        // Check cost cap
        if (totalCost >= MAX_COST) {
            console.log(`${LOG_PREFIX} Cost cap reached ($${totalCost.toFixed(2)} >= $${MAX_COST.toFixed(2)}), stopping`);
            break;
        }

        // Small delay between generations to avoid rate limiting
        if (i < topAvatars.length - 1 && i < MAX_GENERATIONS - 1) {
            await new Promise(r => setTimeout(r, 2000));
        }
    }

    // Mark complete
    await markBackfillComplete({ succeeded, failed, cost: totalCost });

    console.log(`${LOG_PREFIX} ═══════════════════════════════════════════════════════════`);
    console.log(`${LOG_PREFIX} COMPLETE: ${succeeded} succeeded, ${failed} failed, $${totalCost.toFixed(3)} real spend`);
    console.log(`${LOG_PREFIX} ═══════════════════════════════════════════════════════════`);
}
