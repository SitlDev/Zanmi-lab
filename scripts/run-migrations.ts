#!/usr/bin/env npx tsx
/**
 * Safe Migration Runner for Railway Postgres
 * 
 * Automatically applies supabase/migrations/*.sql in order on deploy.
 * 
 * Features:
 * - Tracks applied migrations in schema_migrations table
 * - Runs each migration in a transaction
 * - Uses advisory lock to prevent concurrent runs
 * - Fails deploy loudly on error (non-zero exit code)
 * - Never prints secrets (DATABASE_URL is redacted)
 * - Marks already-existing migrations as applied if objects exist
 * 
 * Usage:
 *   npx tsx scripts/run-migrations.ts
 * 
 * Environment:
 *   DATABASE_URL - PostgreSQL connection string (required)
 */

import { readdir, readFile } from 'fs/promises';
import { join, basename } from 'path';

// ═══════════════════════════════════════════════════════════════════════════════
// ██  CONFIGURATION                                                            ██
// ═══════════════════════════════════════════════════════════════════════════════

// In Docker, scripts run from /app but migrations are at /app/supabase/migrations
// Use __dirname to locate relative to script, with fallback to cwd
const MIGRATIONS_DIR = process.env.MIGRATIONS_DIR || join(process.cwd(), 'supabase', 'migrations');
const ADVISORY_LOCK_ID = 123456789; // Unique lock ID for migrations

// ═══════════════════════════════════════════════════════════════════════════════
// ██  SAFE LOGGING (never print secrets)                                       ██
// ═══════════════════════════════════════════════════════════════════════════════

function log(message: string): void {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] [migrations] ${message}`);
}

function logError(message: string): void {
    const timestamp = new Date().toISOString();
    console.error(`[${timestamp}] [migrations] ERROR: ${message}`);
}

function redactConnectionString(url: string): string {
    try {
        const parsed = new URL(url);
        parsed.password = '***REDACTED***';
        return parsed.toString();
    } catch {
        return '***INVALID_URL***';
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// ██  DATABASE CONNECTION                                                      ██
// ═══════════════════════════════════════════════════════════════════════════════

async function getClient() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
        throw new Error('DATABASE_URL environment variable is not set');
    }
    
    log(`Connecting to database: ${redactConnectionString(connectionString)}`);
    
    // Use postgres package (already installed in the project)
    const postgres = (await import('postgres')).default;
    return postgres(connectionString, {
        max: 1,
        idle_timeout: 20,
        connect_timeout: 10,
    });
}

// ═══════════════════════════════════════════════════════════════════════════════
// ██  SCHEMA MIGRATIONS TABLE                                                  ██
// ═══════════════════════════════════════════════════════════════════════════════

async function ensureMigrationsTable(sql: any): Promise<void> {
    await sql`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            filename TEXT PRIMARY KEY,
            applied_at TIMESTAMPTZ DEFAULT NOW(),
            checksum TEXT
        )
    `;
    log('Ensured schema_migrations table exists');
}

async function getAppliedMigrations(sql: any): Promise<Set<string>> {
    const rows = await sql`SELECT filename FROM schema_migrations`;
    return new Set(rows.map((r: any) => r.filename));
}

async function markMigrationApplied(sql: any, filename: string, checksum: string): Promise<void> {
    await sql`
        INSERT INTO schema_migrations (filename, checksum)
        VALUES (${filename}, ${checksum})
        ON CONFLICT (filename) DO NOTHING
    `;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ██  ADVISORY LOCK (prevent concurrent migrations)                            ██
// ═══════════════════════════════════════════════════════════════════════════════

async function acquireAdvisoryLock(sql: any): Promise<boolean> {
    const result = await sql`SELECT pg_try_advisory_lock(${ADVISORY_LOCK_ID}) as acquired`;
    return result[0]?.acquired === true;
}

async function releaseAdvisoryLock(sql: any): Promise<void> {
    await sql`SELECT pg_advisory_unlock(${ADVISORY_LOCK_ID})`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ██  MIGRATION FILE HANDLING                                                  ██
// ═══════════════════════════════════════════════════════════════════════════════

async function getMigrationFiles(): Promise<string[]> {
    try {
        const files = await readdir(MIGRATIONS_DIR);
        return files
            .filter(f => f.endsWith('.sql'))
            .sort(); // Sorted by filename (date prefix ensures order)
    } catch (err: any) {
        if (err.code === 'ENOENT') {
            log(`Migrations directory not found: ${MIGRATIONS_DIR}`);
            return [];
        }
        throw err;
    }
}

function computeChecksum(content: string): string {
    // Simple hash for change detection
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
        const char = content.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return hash.toString(16);
}

// ═══════════════════════════════════════════════════════════════════════════════
// ██  OBJECT EXISTENCE CHECKS (for marking old migrations as applied)          ██
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Check if key objects from a migration already exist in the database.
 * This allows marking old migrations as "applied" without re-running them.
 * 
 * IMPORTANT: Only add checkers for SCHEMA migrations (CREATE TABLE, ADD COLUMN).
 * Do NOT add checkers for DATA-ONLY migrations (UPDATE, INSERT, user grants).
 * Data migrations should ALWAYS run so they log their NOTICE output.
 * They are idempotent by design and handle all cases gracefully.
 */
async function checkMigrationObjectsExist(sql: any, filename: string): Promise<boolean> {
    // Map of migration files to their key objects
    const migrationChecks: Record<string, () => Promise<boolean>> = {
        '20260329_db_first_stores.sql': async () => {
            const result = await sql`
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.tables 
                    WHERE table_schema = 'public' AND table_name = 'user_settings'
                ) as exists
            `;
            return result[0]?.exists === true;
        },
        '20260406_onboarding_readiness.sql': async () => {
            const result = await sql`
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.tables 
                    WHERE table_schema = 'public' AND table_name = 'users'
                ) as exists
            `;
            return result[0]?.exists === true;
        },
        '20260407_conversation_contexts.sql': async () => {
            const result = await sql`
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.tables 
                    WHERE table_schema = 'public' AND table_name = 'conversation_contexts'
                ) as exists
            `;
            return result[0]?.exists === true;
        },
        '20260721_relationship_metadata.sql': async () => {
            const result = await sql`
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.columns 
                    WHERE table_name = 'relationship_state' AND column_name = 'metadata'
                ) as exists
            `;
            return result[0]?.exists === true;
        },
        '20260722_full_onboarding_schema.sql': async () => {
            const result = await sql`
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.columns 
                    WHERE table_name = 'partners' AND column_name = 'hobbies'
                ) as exists
            `;
            return result[0]?.exists === true;
        },
        '20260722_living_profile.sql': async () => {
            const result = await sql`
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.columns 
                    WHERE table_name = 'users' AND column_name = 'dynamic_profile'
                ) as exists
            `;
            return result[0]?.exists === true;
        },
        '20260723_media_storage.sql': async () => {
            const result = await sql`
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.tables 
                    WHERE table_schema = 'public' AND table_name = 'media'
                ) as exists
            `;
            return result[0]?.exists === true;
        },
        '20260724_bug_reports.sql': async () => {
            const result = await sql`
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.tables 
                    WHERE table_schema = 'public' AND table_name = 'bug_reports'
                ) as exists
            `;
            return result[0]?.exists === true;
        },
        '20260730_message_cost.sql': async () => {
            const result = await sql`
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.columns 
                    WHERE table_name = 'messages' AND column_name = 'cost_cents'
                ) as exists
            `;
            return result[0]?.exists === true;
        },
        '20260730_promo_codes.sql': async () => {
            const result = await sql`
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.tables 
                    WHERE table_schema = 'public' AND table_name = 'promo_codes'
                ) as exists
            `;
            return result[0]?.exists === true;
        },
        '20260731_media_metadata.sql': async () => {
            const result = await sql`
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.columns 
                    WHERE table_name = 'media' AND column_name = 'metadata'
                ) as exists
            `;
            return result[0]?.exists === true;
        },
        '20260801_site_visits_user_agent.sql': async () => {
            const result = await sql`
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.columns 
                    WHERE table_name = 'site_visits' AND column_name = 'user_agent'
                ) as exists
            `;
            return result[0]?.exists === true;
        },
        '20261016_a_system_settings.sql': async () => {
            const result = await sql`
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.tables 
                    WHERE table_schema = 'public' AND table_name = 'system_settings'
                ) as exists
            `;
            return result[0]?.exists === true;
        },
        '20261016_image_safety_audit.sql': async () => {
            const result = await sql`
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.tables 
                    WHERE table_schema = 'public' AND table_name = 'blocked_prompt_attempts'
                ) as exists
            `;
            return result[0]?.exists === true;
        },
        '20261016_test_user_zanmi_plus.sql': async () => {
            // Check if user already has soulmate plan
            const result = await sql`
                SELECT plan_id FROM public.users 
                WHERE email = 'mario-zanmi@mail.grokbot.com'
                LIMIT 1
            `;
            return result[0]?.plan_id === 'soulmate';
        },
        '20261016_b_fix_fk_types.sql': async () => {
            // Check if bug_reports.user_id matches users.id type (type-adaptive)
            const usersType = await sql`
                SELECT data_type FROM information_schema.columns
                WHERE table_schema = 'public' 
                  AND table_name = 'users' 
                  AND column_name = 'id'
            `;
            const bugReportsType = await sql`
                SELECT data_type FROM information_schema.columns
                WHERE table_schema = 'public' 
                  AND table_name = 'bug_reports' 
                  AND column_name = 'user_id'
            `;
            // If tables don't exist yet, let migration run
            if (!usersType[0] || !bugReportsType[0]) return false;
            // If types already match, skip
            return usersType[0]?.data_type === bugReportsType[0]?.data_type;
        },
        // NOTE: No checker for 20261016_c_grant_zanmi_plus_anastasia.sql
        // Data-only migrations (UPDATEs, user grants) should ALWAYS run and
        // log their NOTICE output, never be auto-skipped based on data state.
        // The migration itself is idempotent and handles all cases with NOTICE.
    };

    const checker = migrationChecks[filename];
    if (checker) {
        return await checker();
    }
    
    // For unknown migrations, assume they need to run
    return false;
}

// ═══════════════════════════════════════════════════════════════════════════════
// ██  DIAGNOSTICS                                                              ██
// ═══════════════════════════════════════════════════════════════════════════════

async function logDatabaseState(sql: any): Promise<void> {
    try {
        // Log users.id type for debugging FK issues
        const usersId = await sql`
            SELECT data_type FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'id'
        `;
        if (usersId[0]) {
            log(`Diagnostic: users.id type = ${usersId[0].data_type}`);
        } else {
            log('Diagnostic: users table not found');
        }
        
        // Log existing tables with user_id columns
        const userIdCols = await sql`
            SELECT table_name, data_type 
            FROM information_schema.columns 
            WHERE table_schema = 'public' AND column_name = 'user_id'
            ORDER BY table_name
        `;
        if (userIdCols.length > 0) {
            log(`Diagnostic: Tables with user_id column:`);
            for (const row of userIdCols) {
                log(`  - ${row.table_name}.user_id: ${row.data_type}`);
            }
        }
    } catch (err: any) {
        log(`Diagnostic query failed: ${err.message}`);
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// ██  MIGRATION EXECUTION                                                      ██
// ═══════════════════════════════════════════════════════════════════════════════

async function runMigration(sql: any, filename: string, content: string): Promise<void> {
    log(`Running migration: ${filename}`);
    
    // Run in a transaction
    await sql.begin(async (tx: any) => {
        // Execute the migration SQL
        // Note: postgres.js handles multi-statement SQL correctly
        await tx.unsafe(content);
    });
    
    log(`Completed migration: ${filename}`);
}

// ═══════════════════════════════════════════════════════════════════════════════
// ██  MAIN                                                                     ██
// ═══════════════════════════════════════════════════════════════════════════════

async function main(): Promise<void> {
    log('═══════════════════════════════════════════════════════════════');
    log('  Zanmi Database Migration Runner');
    log('═══════════════════════════════════════════════════════════════');
    
    let sql: any;
    let lockAcquired = false;
    
    try {
        sql = await getClient();
        
        // Acquire advisory lock
        lockAcquired = await acquireAdvisoryLock(sql);
        if (!lockAcquired) {
            log('Another migration is in progress (advisory lock held). Skipping.');
            process.exit(0);
        }
        log('Acquired advisory lock');
        
        // Ensure migrations table exists
        await ensureMigrationsTable(sql);
        
        // Get already-applied migrations
        const applied = await getAppliedMigrations(sql);
        log(`Found ${applied.size} previously applied migrations`);
        
        // Get migration files
        const files = await getMigrationFiles();
        log(`Found ${files.length} migration files`);
        
        if (files.length === 0) {
            log('No migrations to run');
            return;
        }
        
        let appliedCount = 0;
        let skippedCount = 0;
        let markedCount = 0;
        
        for (const filename of files) {
            if (applied.has(filename)) {
                log(`Skipping (already applied): ${filename}`);
                skippedCount++;
                continue;
            }
            
            // Check if migration objects already exist (for existing DBs)
            const objectsExist = await checkMigrationObjectsExist(sql, filename);
            if (objectsExist) {
                log(`Marking as applied (objects exist): ${filename}`);
                const content = await readFile(join(MIGRATIONS_DIR, filename), 'utf-8');
                const checksum = computeChecksum(content);
                await markMigrationApplied(sql, filename, checksum);
                markedCount++;
                continue;
            }
            
            // Read and run the migration
            const content = await readFile(join(MIGRATIONS_DIR, filename), 'utf-8');
            const checksum = computeChecksum(content);
            
            try {
                await runMigration(sql, filename, content);
                await markMigrationApplied(sql, filename, checksum);
                appliedCount++;
            } catch (err: any) {
                logError(`Migration failed: ${filename}`);
                logError(err.message || String(err));
                
                // Log diagnostic info to help debug FK/type issues
                log('Running diagnostics...');
                await logDatabaseState(sql);
                
                // Re-throw to fail the deploy
                throw new Error(`Migration ${filename} failed: ${err.message}`);
            }
        }
        
        log('───────────────────────────────────────────────────────────────');
        log(`migrations: applied ${appliedCount} / skipped ${skippedCount + markedCount}`);
        log(`  (${markedCount} marked as existing, ${skippedCount} previously applied)`);
        log('═══════════════════════════════════════════════════════════════');
        
    } finally {
        if (lockAcquired && sql) {
            await releaseAdvisoryLock(sql);
            log('Released advisory lock');
        }
        if (sql) {
            await sql.end();
        }
    }
}

main()
    .then(() => {
        log('Migration runner completed successfully');
        process.exit(0);
    })
    .catch((err) => {
        logError('Migration runner failed');
        logError(err.message || String(err));
        // Exit with non-zero code to fail the deploy
        process.exit(1);
    });
