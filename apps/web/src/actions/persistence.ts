"use server";

import { sql, upsertTable, updateTable } from '@/lib/db';
import { resolveCompanionIdForWrite, withCompanionId, companionScope, activePartnerIdSql } from '@/lib/active-companion';
import { getAuthUser } from '@/lib/session';

// ─── SETTINGS ─────────────────────────────────────────────────────────────────

export async function saveUserSettings(settings: {
    theme?: string;
    voice_id?: string;
    whisper_mode?: boolean;
    haptic_enabled?: boolean;
    haptic_intensity?: number;
    voice_volume?: number;
    ambient_volume?: number;
    love_language?: string;
    soundscape_enabled?: boolean;
    soundscape_id?: string;
    auto_vision_memory?: boolean;
    realistic_friction?: boolean;
}) {
    const user = await getAuthUser();
    if (!user) return { success: false };

    try {
        await upsertTable('user_settings', ['user_id'], {
            user_id: user.id,
            ...settings,
            updated_at: new Date().toISOString()
        });
        return { success: true };
    } catch (err: any) {
        return { success: false, error: err.message };
    }
}

export async function getUserSettings() {
    const user = await getAuthUser();
    if (!user) return null;

    try {
        const rows = await sql`SELECT * FROM user_settings WHERE user_id = ${user.id} LIMIT 1`;
        return rows[0] || null;
    } catch (err) {
        return null;
    }
}


// ─── MILESTONES ───────────────────────────────────────────────────────────────

export async function saveMilestone(milestone: {
    title: string;
    description: string;
    icon?: string;
    phase_id?: number;
    category?: string;
    intensity?: number;
}) {
    const user = await getAuthUser();
    if (!user) return { success: false };

    try {
        await upsertTable('partner_milestones', ['id'], await withCompanionId(user.id, {
            user_id: user.id,
            ...milestone
        }));

        // Send a milestone notification email to the user!
        if (user.email) {
            try {
                // Fetch partner name
                const partnerRows = await sql`SELECT name FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} LIMIT 1`;
                const partnerName = partnerRows[0]?.name || 'Your Companion';

                const { buildMilestoneEmail } = await import('@/lib/emails/milestone-email');
                const mail = buildMilestoneEmail({
                    email: user.email,
                    partnerName,
                    milestoneTitle: milestone.title,
                    milestoneDescription: milestone.description,
                    name: (user as any).name || undefined
                });

                const { sendEmail } = await import('@/lib/email');
                await sendEmail({
                    from: 'Zanmi Companion <support@zanmi.app>',
                    to: user.email,
                    subject: `New Milestone with ${partnerName}: ${milestone.title}`,
                    html: mail.html,
                    category: 'notification',
                });
                console.log(`[Persistence] Sent milestone email to ${user.email}`);
            } catch (emailErr: any) {
                console.error('[Persistence Milestone Email Error]', emailErr?.message);
            }
        }

        return { success: true };
    } catch (err: any) {
        return { success: false, error: err.message };
    }
}

export async function getMilestones() {
    const user = await getAuthUser();
    if (!user) return [];

    try {
        const rows = await sql`SELECT * FROM partner_milestones WHERE user_id = ${user.id} AND ${companionScope(user.id)} ORDER BY created_at DESC`;
        return rows;
    } catch (err) {
        return [];
    }
}

// ─── LOREBOOK ─────────────────────────────────────────────────────────────────

export async function saveLoreEntry(entry: {
    key: string;
    value: string;
    is_enabled?: boolean;
}) {
    const user = await getAuthUser();
    if (!user) return { success: false };

    try {
        const rows = await sql`
            INSERT INTO partner_lore (user_id, key, value, is_enabled, partner_id)
            VALUES (${user.id}, ${entry.key}, ${entry.value}, ${entry.is_enabled ?? true}, ${await resolveCompanionIdForWrite(user.id)})
            RETURNING id
        `;
        return { success: true, id: rows[0]?.id };
    } catch (err: any) {
        return { success: false, error: err.message };
    }
}

/**
 * Save many lorebook entries in one round trip. Character cards can carry hundreds of world-info entries;
 * saving them one server action at a time queued every other action behind them (Settings froze, the importer
 * sat on "Syncing...").
 */
export async function saveLoreEntries(entries: { key: string; value: string }[]) {
    const user = await getAuthUser();
    if (!user) return { success: false, saved: [] as { id: string; key: string; value: string }[], error: 'Unauthorized' };
    const lorePartnerId = await resolveCompanionIdForWrite(user.id);

    const rows = (Array.isArray(entries) ? entries : [])
        .map((e) => ({ key: String(e?.key ?? '').slice(0, 500).trim(), value: String(e?.value ?? '').slice(0, 10000).trim() }))
        .filter((e) => e.key && e.value)
        .slice(0, 500)
        .map((e) => ({ user_id: user.id, key: e.key, value: e.value, is_enabled: true, partner_id: lorePartnerId }));
    if (rows.length === 0) return { success: true, saved: [] as { id: string; key: string; value: string }[] };

    try {
        const inserted = await sql`
            INSERT INTO partner_lore ${sql(rows, 'user_id', 'key', 'value', 'is_enabled', 'partner_id')}
            RETURNING id, key, value
        `;
        return { success: true, saved: inserted.map((r: any) => ({ id: String(r.id), key: r.key, value: r.value })) };
    } catch (err: any) {
        console.error('[saveLoreEntries] insert failed:', err?.message);
        return { success: false, saved: [] as { id: string; key: string; value: string }[], error: 'Could not save the lorebook entries.' };
    }
}

export async function updateLoreEntry(id: string, updates: { key?: string; value?: string; is_enabled?: boolean }) {
    const user = await getAuthUser();
    if (!user) return { success: false };

    try {
        await updateTable('partner_lore', { id, user_id: user.id }, updates);
        return { success: true };
    } catch (err) {
        return { success: false };
    }
}

export async function deleteLoreEntry(id: string) {
    const user = await getAuthUser();
    if (!user) return { success: false };

    try {
        await sql`DELETE FROM partner_lore WHERE id = ${id} AND user_id = ${user.id}`;
        return { success: true };
    } catch (err) {
        return { success: false };
    }
}

export async function getLoreEntries() {
    const user = await getAuthUser();
    if (!user) return [];

    try {
        const rows = await sql`SELECT * FROM partner_lore WHERE user_id = ${user.id} AND ${companionScope(user.id)} ORDER BY created_at ASC`;
        return rows;
    } catch (err) {
        return [];
    }
}

export async function clearLoreEntries() {
    const user = await getAuthUser();
    if (!user) return { success: false };

    try {
        await sql`DELETE FROM partner_lore WHERE user_id = ${user.id} AND ${companionScope(user.id)}`;
        return { success: true };
    } catch (err) {
        return { success: false };
    }
}

// ─── AGE VERIFICATION ─────────────────────────────────────────────────────────

export async function setAgeVerified(_clientCalculatedAge?: number, dob?: string): Promise<{ success: boolean; error?: 'UNAUTHORIZED' | 'INVALID_DOB' | 'UNDER_MIN_AGE' | 'SERVER_ERROR'; minAge?: number }> {
    const user = await getAuthUser();
    if (!user) return { success: false, error: 'UNAUTHORIZED' };

    // Server-side 25+ enforcement: recompute age from the submitted DOB; never trust the client's number.
    const { calculateAgeFromDob, MIN_USER_AGE } = await import('@/lib/age-policy');
    const age = calculateAgeFromDob(dob);
    if (age === null) return { success: false, error: 'INVALID_DOB', minAge: MIN_USER_AGE };
    if (age < MIN_USER_AGE) return { success: false, error: 'UNDER_MIN_AGE', minAge: MIN_USER_AGE };

    try {
        const metadataUpdate: Record<string, any> = { user_age: age, dob };

        if (Object.keys(metadataUpdate).length > 0) {
            await sql`
                UPDATE users
                SET age_verified = TRUE,
                    age_verified_at = NOW(),
                    metadata = COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify(metadataUpdate)}::jsonb
                WHERE id = ${user.id}
            `;
        } else {
            await sql`
                UPDATE users
                SET age_verified = TRUE,
                    age_verified_at = NOW()
                WHERE id = ${user.id}
            `;
        }
        return { success: true };
    } catch (err) {
        return { success: false, error: 'SERVER_ERROR' };
    }
}

export async function getAgeVerificationStatus() {
    const user = await getAuthUser();
    if (!user) return false;

    try {
        const rows = await sql`SELECT age_verified FROM users WHERE id = ${user.id} LIMIT 1`;
        return rows[0]?.age_verified ?? false;
    } catch (err) {
        return false;
    }
}

// ─── LOVE LETTERS ─────────────────────────────────────────────────────────────

export async function saveLetter(letter: {
    sender: 'partner' | 'user';
    subject: string;
    content: string;
    paper_style: string;
}) {
    const user = await getAuthUser();
    if (!user) return { success: false };

    try {
        const rows = await sql`
            INSERT INTO partner_letters (user_id, sender, subject, content, paper_style)
            VALUES (${user.id}, ${letter.sender}, ${letter.subject}, ${letter.content}, ${letter.paper_style})
            RETURNING id
        `;
        const letterId = rows[0]?.id;

        // If the companion is sending a letter, also send a transactional email to the user!
        if (letter.sender === 'partner' && user.email) {
            try {
                // Fetch partner name
                const partnerRows = await sql`SELECT name FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} LIMIT 1`;
                const partnerName = partnerRows[0]?.name || 'Your Companion';
                
                const { getEmailHtml } = await import('@/lib/email-template');
                const mailHtml = getEmailHtml({
                    title: letter.subject || `A Letter from ${partnerName}`,
                    body: letter.content.replace(/\n/g, '<br />'),
                    buttonUrl: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://zanmi.app'}/app/chronicle`,
                    buttonText: 'Read on Zanmi'
                });

                const { sendEmail } = await import('@/lib/email');
                const fromEmail = 'Zanmi Companion <support@zanmi.app>';
                await sendEmail({
                    from: fromEmail,
                    to: user.email,
                    subject: letter.subject || `A new letter from ${partnerName}`,
                    html: mailHtml,
                    category: 'notification',
                });
                console.log(`[Persistence] Sent companion letter email to ${user.email}`);
            } catch (emailErr: any) {
                console.error('[Persistence Letter Email Error]', emailErr?.message);
            }
        }

        return { success: true, id: letterId };
    } catch (err: any) {
        console.error("saveLetter error:", err);
        return { success: false, error: err.message };
    }
}

export async function getLetters() {
    const user = await getAuthUser();
    if (!user) return [];

    try {
        const rows = await sql`
            SELECT * FROM partner_letters 
            WHERE user_id = ${user.id} 
            ORDER BY created_at DESC
        `;
        return rows;
    } catch (err) {
        console.error("getLetters error:", err);
        return [];
    }
}

export async function markLetterRead(id: string) {
    const user = await getAuthUser();
    if (!user) return { success: false };

    try {
        await sql`
            UPDATE partner_letters 
            SET is_read = TRUE 
            WHERE id = ${id} AND user_id = ${user.id}
        `;
        return { success: true };
    } catch (err: any) {
        console.error("markLetterRead error:", err);
        return { success: false, error: err.message };
    }
}
