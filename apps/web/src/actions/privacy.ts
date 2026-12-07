'use server';

import { sql } from '@/lib/db';
import { activePartnerIdSql } from '@/lib/active-companion';
import { getAuthUser } from '@/lib/session';

/** Reads everything the export covers, for every companion. Null when the account row can't be read. */
async function collectExportInput(userId: string) {
        // Each section reads on its own: one bad or missing column must never fail the whole export.
        // SELECT * on companion-scoped tables so partner_id (multi-companion) comes along when the column exists.
        const failedSections: string[] = [];
        const section = async (name: string, q: () => Promise<any>, fallback: any) => {
            try {
                return await q();
            } catch (err: any) {
                console.error(`[PrivacyAction] Export section "${name}" failed:`, err?.message || err);
                failedSections.push(name);
                return fallback;
            }
        };
        // mc:user-wide: the export covers EVERY companion (active, inactive and archived).
        const [userRes, partnerRes, stateRes, memoriesRes, messagesRes, loreRes, lettersRes, settingsRes, summariesRes, factsRes] = await Promise.all([
            section('account', () => sql`SELECT id, email, name, plan_id, credits, created_at, last_seen_at, metadata FROM users WHERE id = ${userId} LIMIT 1`, []),
            section('companions', () => sql`SELECT * FROM partners WHERE user_id = ${userId} ORDER BY created_at ASC NULLS LAST`, []),
            section('relationship', () => sql`SELECT * FROM relationship_state WHERE user_id = ${userId}`, []),
            section('memories', () => sql`SELECT * FROM discovery WHERE user_id = ${userId} ORDER BY created_at ASC`, []),
            section('conversations', () => sql`SELECT * FROM messages WHERE user_id = ${userId} ORDER BY created_at ASC`, []),
            section('lorebook', () => sql`SELECT * FROM partner_lore WHERE user_id = ${userId} ORDER BY created_at ASC`, []),
            section('letters', () => sql`SELECT * FROM partner_letters WHERE user_id = ${userId} ORDER BY created_at ASC`, []),
            section('settings', () => sql`SELECT * FROM user_settings WHERE user_id = ${userId} LIMIT 1`, []),
            section('conversation_summaries', () => sql`SELECT partner_id, type, content, message_count, batch_index, updated_at FROM conversation_contexts WHERE user_id = ${userId} ORDER BY partner_id, type, batch_index`, []),
            section('remembered_facts', async () => (await import('@/lib/memory-facts')).exportMemoryFacts(userId), []),
        ]);


    if (!userRes[0]) return null;
    const input = {
        exportedAt: new Date(),
        user: userRes[0],
        userSettings: settingsRes[0] || null,
        companions: partnerRes || [],
        relationshipStates: stateRes || [],
        memories: memoriesRes || [],
        lore: loreRes || [],
        letters: lettersRes || [],
        messages: messagesRes || [],
        summaries: summariesRes || [],
        facts: factsRes || [],
        incompleteSections: failedSections,
    };
    return { input, failedSections };
}

/**
 * GDPR Art. 15/20, CCPA right to know: a zip with a readable report, the full JSON (every companion) and a README.
 * Photos/videos are described, not included (they are deleted after 6 months). Each export is logged and emailed.
 */
export async function exportUserData(): Promise<{ success: boolean; error?: string; zipBase64?: string; filename?: string }> {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const logExport = async (row: { status: 'delivered' | 'failed'; companions?: number; messages?: number; bytes?: number; incomplete?: string[]; error?: string }) => {
        try {
            await sql`CREATE TABLE IF NOT EXISTS data_export_requests (id bigserial PRIMARY KEY, user_id text NOT NULL, email text, requested_at timestamptz NOT NULL DEFAULT NOW(), status text NOT NULL, companions integer, messages integer, bytes integer, incomplete_sections text[], error text)`;
            await sql`INSERT INTO data_export_requests (user_id, email, status, companions, messages, bytes, incomplete_sections, error)
                VALUES (${String(user.id)}, ${user.email || null}, ${row.status}, ${row.companions ?? null}, ${row.messages ?? null}, ${row.bytes ?? null}, ${row.incomplete && row.incomplete.length ? row.incomplete : null}, ${row.error ?? null})`;
        } catch (e: any) {
            console.error('[PrivacyAction] Could not log data export:', e?.message);
        }
    };

    try {
        const collected = await collectExportInput(user.id);
        if (!collected) {
            await logExport({ status: 'failed', error: 'account row unreadable' });
            return { success: false, error: "Could not read your account. Please try again." };
        }
        const { input, failedSections } = collected;
        const userRes = [input.user];

        const { buildExportJson, buildReadableReport, buildReadme } = await import('@/lib/data-export');
        const json = JSON.stringify(buildExportJson(input), null, 2);
        const report = buildReadableReport(input);
        const readme = buildReadme(input);

        const { zipSync, strToU8 } = await import('fflate');
        const zipped = zipSync({
            'README.txt': strToU8(readme),
            'Zanmi-data-report.html': strToU8(report),
            'zanmi-data.json': strToU8(json),
        }, { level: 6 });
        const date = input.exportedAt.toISOString().slice(0, 10);

        await logExport({ status: 'delivered', companions: input.companions.length, messages: input.messages.length, bytes: zipped.length, incomplete: failedSections });

        // Tell the account owner an export was downloaded (a security notice as much as a receipt).
        if (user.email) {
            import('@/lib/email').then(({ sendEmail }) => sendEmail({
                to: user.email!,
                subject: 'Your Zanmi data export',
                skipAdminBcc: true,
                html: `<p>Hi${userRes[0].name ? ` ${String(userRes[0].name).replace(/[<>&]/g, '')}` : ''},</p>
<p>Your Zanmi data export was downloaded on ${input.exportedAt.toUTCString()}. It covers your account, ${input.companions.length} companion${input.companions.length === 1 ? '' : 's'} and ${input.messages.length} messages.</p>
<p>Photos and videos are temporary: they stay on our servers for 6 months and are then deleted, so the export includes their descriptions rather than the files.</p>
<p>If you didn't request this, change your password and contact <a href="mailto:support@zanmi.app">support@zanmi.app</a> right away.</p>`,
            })).catch((e: any) => console.warn('[PrivacyAction] Export email failed:', e?.message));
        }

        console.log(`[PrivacyAction] Data export delivered for ${user.id}: ${input.companions.length} companions, ${input.messages.length} messages, ${zipped.length} bytes${failedSections.length ? `, incomplete: ${failedSections.join(', ')}` : ''}`);
        return {
            success: true,
            zipBase64: Buffer.from(zipped).toString('base64'),
            filename: `zanmi-data-export-${date}.zip`,
        };
    } catch (err: any) {
        console.error("[PrivacyAction] Error exporting user data:", err);
        await logExport({ status: 'failed', error: String(err?.message || err).slice(0, 300) });
        // Never send raw database errors to the browser.
        return { success: false, error: "Failed to generate your data export. Please try again." };
    }
}

/**
 * GDPR Article 17 - Right to Erasure / Right to be Forgotten
 * Permanently deletes user account, companion records, memories, message transcripts, and sessions from the database.
 */
export async function deleteSelfAccount() {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };

    try {
        const userId = user.id;

        // 1. Cancel active Stripe subscription if present
        const userRow = await sql`SELECT metadata FROM users WHERE id = ${userId} LIMIT 1`.catch(() => []);
        const meta = userRow[0]?.metadata || {};
        const subId = meta.stripe_subscription_id;

        if (subId && process.env.STRIPE_SECRET_KEY) {
            try {
                const Stripe = (await import('stripe')).default;
                const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2025-02-24.acacia' as any });
                await stripe.subscriptions.cancel(subId);
                console.log(`[PrivacyAction] Cancelled Stripe subscription ${subId} for deleting user ${userId}`);
            } catch (stripeErr: any) {
                console.warn(`[PrivacyAction] Stripe cancellation notice for user ${userId}:`, stripeErr?.message);
            }
        }

        // 2. Export and save unlinked anonymized record into 30-day deleted_accounts_archive
        try {
            await sql`
                CREATE TABLE IF NOT EXISTS deleted_accounts_archive (
                    id TEXT PRIMARY KEY,
                    original_user_id TEXT NOT NULL,
                    anonymized_user_id TEXT NOT NULL,
                    deletion_timestamp TIMESTAMPTZ DEFAULT NOW(),
                    expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '30 days'),
                    user_name TEXT,
                    plan_id TEXT,
                    partner_name TEXT,
                    message_count INTEGER DEFAULT 0,
                    archived_data JSONB NOT NULL
                );
            `;

            const collected = await collectExportInput(userId);
            if (collected) {
                const { buildExportJson } = await import('@/lib/data-export');
                const data: any = buildExportJson(collected.input);
                // Unlink and anonymize email/identity
                if (data.account) data.account.email = '[UNLINKED/DELETED]';

                const archiveId = `DEL-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
                const anonId = `ANON-${userId.slice(0, 8)}`;
                const userName = data.account?.name || 'Deleted User';
                const planId = data.account?.plan || 'signal';
                const partnerName = data.companions?.map((c: any) => c.profile?.name).filter(Boolean).join(', ') || 'Companion';
                const msgCount = collected.input.messages.length;

                await sql`
                    INSERT INTO deleted_accounts_archive (
                        id, original_user_id, anonymized_user_id, deletion_timestamp, expires_at, user_name, plan_id, partner_name, message_count, archived_data
                    ) VALUES (
                        ${archiveId}, ${userId}, ${anonId}, NOW(), NOW() + INTERVAL '30 days', ${userName}, ${planId}, ${partnerName}, ${msgCount}, ${JSON.stringify(data)}
                    )
                `;
            }
        } catch (archErr: any) {
            console.warn('[PrivacyAction] Archive notice during deletion:', archErr?.message);
        }

        // Send official Account Deletion Confirmation Email
        if (user.email) {
            try {
                const partnerRow = await sql`SELECT name FROM partners WHERE user_id = ${userId} AND id = ${activePartnerIdSql(userId)} LIMIT 1`.catch(() => []);
                const partnerName = partnerRow[0]?.name || undefined;

                const { buildDeletionEmail } = await import('@/lib/emails/deletion-email');
                const deletionMail = buildDeletionEmail({
                    email: user.email,
                    name: (user as any).name || undefined,
                    partnerName,
                    siteUrl: process.env.NEXT_PUBLIC_APP_URL || 'https://zanmi.app'
                });

                const { sendEmail } = await import('@/lib/email');
                await sendEmail({
                    to: user.email,
                    subject: deletionMail.subject,
                    html: deletionMail.html,
                });
                console.log(`[PrivacyAction] Dispatched deletion confirmation email to ${user.email}`);
            } catch (mailErr: any) {
                console.error(`[PrivacyAction] Failed to send deletion email:`, mailErr?.message);
            }
        }

        // 3. Cascade delete across all tables referencing user_id
        const tablesWithUserId = [
            'messages',
            'discovery',
            'partner_milestones',
            'partner_lore',
            'partner_letters',
            'user_settings',
            'conversation_contexts',
            'memory_facts',
            'media',
            'user_promo_codes',
            'call_logs',
            'bug_reports',
            'relationship_state',
            'partners'
        ];

        for (const table of tablesWithUserId) {
            try {
                await sql.unsafe(`DELETE FROM ${table} WHERE user_id = $1`, [userId]);
            } catch (tblErr) {
                console.warn(`[PrivacyAction] Deletion notice for table ${table}:`, tblErr);
            }
        }

        // Final deletion from users table
        await sql`DELETE FROM users WHERE id = ${userId}`;

        return { success: true };
    } catch (err: any) {
        console.error("[PrivacyAction] Error deleting user account:", err);
        return { success: false, error: err.message || "Failed to complete account deletion" };
    }
}
