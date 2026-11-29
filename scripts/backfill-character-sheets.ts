#!/usr/bin/env npx tsx
/**
 * Backfill Character Sheets for Existing Companions
 * 
 * MANUAL ONE-OFF SCRIPT - Not automatic on deploy.
 * 
 * This script generates character sheets for all companions that don't have one yet.
 * Uses Fal.ai flux-pulid model with app-owned avatar images as references.
 * It processes companions in batches with rate limiting to avoid API throttling.
 * 
 * Usage:
 *   npx tsx scripts/backfill-character-sheets.ts [--limit=N] [--delay=MS]
 * 
 * Options:
 *   --limit=N    Maximum number of companions to process (default: 100)
 *   --delay=MS   Delay between generations in milliseconds (default: 2000)
 *   --dry-run    Show cost estimate and list companions without generating
 * 
 * Prerequisites:
 *   1. Run the migration first:
 *      psql $DATABASE_URL -f supabase/migrations/20261016_character_sheets.sql
 *   2. Ensure FAL_KEY or FAL_AI_KEY is set in environment
 *   3. Ensure DATABASE_URL is set in environment
 * 
 * Example:
 *   # Dry run to see cost estimate:
 *   DATABASE_URL="postgresql://..." npx tsx scripts/backfill-character-sheets.ts --dry-run
 * 
 *   # Actually run the backfill:
 *   DATABASE_URL="postgresql://..." FAL_KEY="..." npx tsx scripts/backfill-character-sheets.ts --limit=50
 * 
 * Cost:
 *   - Model: fal-ai/flux-pulid (https://fal.ai/models/fal-ai/flux-pulid/api)
 *   - Pricing: $0.0333 per megapixel
 *   - Per avatar: 4 panels × $0.0333 = ~$0.133
 */

import { config } from 'dotenv';
import { resolve } from 'path';

// Load environment from .env.local
config({ path: resolve(process.cwd(), '.env.local') });
config({ path: resolve(process.cwd(), '.env') });

import { sql } from '../apps/web/src/lib/db';
import { 
    generateCharacterSheet,
    estimateBackfillCost,
} from '../apps/web/src/actions/character-sheet';
import { generateLockedAppearance } from '../packages/core/src/constants/avatar-visuals';
import { getAvatarVisualAnchorObject } from '../packages/core/src/constants/avatar-visuals';

// Parse CLI arguments
function parseArgs(): { limit: number; delay: number; dryRun: boolean } {
    const args = process.argv.slice(2);
    let limit = 100;
    let delay = 2000;
    let dryRun = false;

    for (const arg of args) {
        if (arg.startsWith('--limit=')) {
            limit = parseInt(arg.split('=')[1], 10) || 100;
        } else if (arg.startsWith('--delay=')) {
            delay = parseInt(arg.split('=')[1], 10) || 2000;
        } else if (arg === '--dry-run') {
            dryRun = true;
        }
    }

    return { limit, delay, dryRun };
}

async function main() {
    const { limit, delay, dryRun } = parseArgs();

    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  Character Sheet Backfill Script');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`  Mode:  ${dryRun ? 'DRY RUN (no changes)' : 'LIVE'}`);
    console.log(`  Limit: ${limit} companions`);
    console.log(`  Delay: ${delay}ms between generations`);
    console.log('───────────────────────────────────────────────────────────────');

    // Check prerequisites
    if (!process.env.DATABASE_URL) {
        console.error('ERROR: DATABASE_URL environment variable is not set');
        process.exit(1);
    }

    const falKey = process.env.FAL_KEY || process.env.FAL_AI_KEY;
    if (!dryRun && !falKey) {
        console.error('ERROR: FAL_KEY or FAL_AI_KEY environment variable is not set');
        process.exit(1);
    }

    // Fetch companions needing character sheets
    console.log('\nFetching companions without character sheets...');
    
    let companions: Array<{ id: string; avatar_id: string; locked_appearance: string | null; name: string }>;
    try {
        companions = await sql`
            SELECT id, avatar_id, locked_appearance, name
            FROM public.partners
            WHERE character_sheet_url IS NULL 
              AND avatar_id IS NOT NULL
              AND avatar_id != ''
            ORDER BY created_at ASC
            LIMIT ${limit}
        ` as any;
    } catch (err: any) {
        console.error('Database error:', err.message);
        process.exit(1);
    }

    console.log(`Found ${companions.length} companions needing character sheets.\n`);

    if (companions.length === 0) {
        console.log('Nothing to do. All companions have character sheets.');
        process.exit(0);
    }

    if (dryRun) {
        // Get cost estimate
        console.log('\n📊 COST ESTIMATE (Fal.ai flux-pulid)');
        console.log('───────────────────────────────────────────────────────────────');
        
        const costEstimate = await estimateBackfillCost();
        console.log(`  Total avatars needing sheets: ${costEstimate.totalAvatars}`);
        console.log(`  Panels per avatar:            ${costEstimate.panelsPerAvatar}`);
        console.log(`  Cost per panel:               $${costEstimate.costPerPanel.toFixed(4)} USD`);
        console.log(`  Cost per avatar:              $${costEstimate.costPerAvatar.toFixed(4)} USD`);
        console.log(`  ─────────────────────────────`);
        console.log(`  💰 TOTAL ESTIMATED COST:      $${costEstimate.totalEstimatedCost.toFixed(2)} USD`);
        console.log('───────────────────────────────────────────────────────────────');
        console.log('  Model: fal-ai/flux-pulid');
        console.log('  Pricing: https://fal.ai/models/fal-ai/flux-pulid/api');
        console.log('───────────────────────────────────────────────────────────────');
        
        console.log('\n📋 COMPANIONS TO PROCESS (sample):');
        console.log('───────────────────────────────────────────────────────────────');
        for (const c of companions.slice(0, 10)) {
            const anchor = getAvatarVisualAnchorObject(c.avatar_id);
            console.log(`  - ${c.name || 'Unnamed'} (${c.id.slice(0,8)}...)`);
            console.log(`    Avatar: ${c.avatar_id}`);
            console.log(`    Has anchor: ${anchor ? 'Yes' : 'No'}`);
            console.log(`    Has locked appearance: ${c.locked_appearance ? 'Yes' : 'No'}`);
        }
        if (companions.length > 10) {
            console.log(`  ... and ${companions.length - 10} more`);
        }
        
        console.log('\n───────────────────────────────────────────────────────────────');
        console.log('  To run the backfill, remove the --dry-run flag.');
        console.log('  Example: npx tsx scripts/backfill-character-sheets.ts --limit=50');
        console.log('═══════════════════════════════════════════════════════════════\n');
        process.exit(0);
    }

    // Process companions
    let processed = 0;
    let succeeded = 0;
    let failed = 0;

    for (const companion of companions) {
        processed++;
        const progress = `[${processed}/${companions.length}]`;
        console.log(`${progress} Processing: ${companion.name || 'Unnamed'} (${companion.avatar_id})`);

        try {
            const result = await generateCharacterSheet({
                avatarId: companion.avatar_id,
                partnerId: companion.id,
                lockedAppearance: companion.locked_appearance || undefined,
            });

            if (result.success) {
                succeeded++;
                console.log(`  ✓ Success`);
                console.log(`    Sheet: ${result.characterSheetUrl?.slice(0, 60)}...`);
                console.log(`    Face:  ${result.faceCloseupUrl?.slice(0, 60)}...`);
                console.log(`    Seed:  ${result.avatarSeed}`);
            } else {
                failed++;
                console.log(`  ✗ Failed: ${result.error}`);
            }
        } catch (err: any) {
            failed++;
            console.log(`  ✗ Exception: ${err.message}`);
        }

        // Rate limiting
        if (processed < companions.length) {
            console.log(`  Waiting ${delay}ms...`);
            await new Promise(r => setTimeout(r, delay));
        }
    }

    // Summary
    console.log('\n───────────────────────────────────────────────────────────────');
    console.log('  SUMMARY');
    console.log('───────────────────────────────────────────────────────────────');
    console.log(`  Processed: ${processed}`);
    console.log(`  Succeeded: ${succeeded}`);
    console.log(`  Failed:    ${failed}`);
    console.log('═══════════════════════════════════════════════════════════════');

    process.exit(failed > 0 ? 1 : 0);
}

main().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
