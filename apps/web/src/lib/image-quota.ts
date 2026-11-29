/**
 * Free-user monthly photo quota. Reserved BEFORE generation so two concurrent
 * requests cannot both deliver a photo when only one slot remains.
 * Released if generation, safety, or storage fails (user is not charged).
 *
 * Stored in a server-only `image_quota` table, not user metadata.
 */

import { sql } from '@/lib/db';
import {
    FREE_USER_MONTHLY_IMAGE_LIMIT,
    getCurrentMonthKey,
} from './image-quota-policy';

export {
    FREE_USER_MONTHLY_IMAGE_LIMIT,
    decideDeliveredPhotoQuota,
    getCurrentMonthKey,
    shouldReleaseReservedQuota,
} from './image-quota-policy';

export type QuotaSnapshot = { used: number; remaining: number; monthKey: string };
export type QuotaClaim = QuotaSnapshot & { success: boolean };

let imageQuotaTableEnsured = false;

export async function ensureImageQuotaTable(): Promise<void> {
    if (imageQuotaTableEnsured) return;
    try {
        await sql`
            CREATE TABLE IF NOT EXISTS image_quota (
                user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                month_key VARCHAR(7) NOT NULL,
                used INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                updated_at TIMESTAMPTZ DEFAULT NOW(),
                PRIMARY KEY (user_id, month_key)
            )
        `;
        imageQuotaTableEnsured = true;
    } catch (e: any) {
        if (e?.code === '42P07') {
            imageQuotaTableEnsured = true;
        } else {
            console.warn('[Image Quota] Table creation warning:', e?.message);
            imageQuotaTableEnsured = true;
        }
    }
}

export async function getFreeImageQuotaUsage(userId: string): Promise<QuotaSnapshot> {
    await ensureImageQuotaTable();
    const monthKey = getCurrentMonthKey();
    const rows = await sql`
        SELECT used FROM image_quota
        WHERE user_id = ${userId} AND month_key = ${monthKey}
        LIMIT 1
    `;
    const used = rows[0]?.used ?? 0;
    return {
        used,
        remaining: Math.max(0, FREE_USER_MONTHLY_IMAGE_LIMIT - used),
        monthKey,
    };
}

/**
 * Atomically reserve one free-user slot. Same upsert as the old increment-after-success
 * path, but callers must invoke this BEFORE generate and release on failure.
 */
export async function tryReserveFreeImageQuota(userId: string): Promise<QuotaClaim> {
    await ensureImageQuotaTable();
    const monthKey = getCurrentMonthKey();
    const result = await sql`
        INSERT INTO image_quota (user_id, month_key, used, updated_at)
        VALUES (${userId}, ${monthKey}, 1, NOW())
        ON CONFLICT (user_id, month_key)
        DO UPDATE SET
            used = image_quota.used + 1,
            updated_at = NOW()
        WHERE image_quota.used < ${FREE_USER_MONTHLY_IMAGE_LIMIT}
        RETURNING used
    `;

    if (result.length > 0) {
        const newUsed = result[0].used;
        console.log(`[Image AI] Free user ${userId} quota reserved: ${newUsed}/${FREE_USER_MONTHLY_IMAGE_LIMIT} this month`);
        return {
            success: true,
            used: newUsed,
            remaining: Math.max(0, FREE_USER_MONTHLY_IMAGE_LIMIT - newUsed),
            monthKey,
        };
    }

    const current = await getFreeImageQuotaUsage(userId);
    console.log(`[Image AI] Free user ${userId} quota reserve blocked: already at ${current.used}/${FREE_USER_MONTHLY_IMAGE_LIMIT}`);
    return {
        success: false,
        used: current.used,
        remaining: 0,
        monthKey,
    };
}

/** Undo a reservation when the photo is not delivered. Never goes below 0. */
export async function releaseFreeImageQuota(userId: string): Promise<QuotaSnapshot> {
    await ensureImageQuotaTable();
    const monthKey = getCurrentMonthKey();
    const result = await sql`
        UPDATE image_quota
        SET used = image_quota.used - 1,
            updated_at = NOW()
        WHERE user_id = ${userId}
          AND month_key = ${monthKey}
          AND used > 0
        RETURNING used
    `;
    const used = result[0]?.used ?? 0;
    console.log(`[Image AI] Free user ${userId} quota released: ${used}/${FREE_USER_MONTHLY_IMAGE_LIMIT} this month`);
    return {
        used,
        remaining: Math.max(0, FREE_USER_MONTHLY_IMAGE_LIMIT - used),
        monthKey,
    };
}

