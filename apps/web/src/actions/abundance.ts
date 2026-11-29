"use server";

import { sql } from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { STRIPE_PRODUCTS, PackId } from '@/lib/stripe-products';
import { getAuthUser } from '@/lib/session';

function sanitizeUserMetadata(raw: any) {
    let meta = raw;
    if (typeof meta === 'string') {
        try {
            meta = JSON.parse(meta);
        } catch {
            meta = {};
        }
    }
    if (Array.isArray(meta)) {
        const merged: any = {};
        for (const item of meta) {
            let obj = item;
            if (typeof obj === 'string') {
                try { obj = JSON.parse(obj); } catch { obj = {}; }
            }
            if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
                Object.assign(merged, obj);
            }
        }
        meta = merged;
    }
    if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
        meta = {};
    }
    function flattenMeta(obj: any): any {
        if (!obj || typeof obj !== 'object') return {};
        let result: any = {};
        if (Array.isArray(obj)) {
            for (const item of obj) {
                let parsed = item;
                if (typeof parsed === 'string') {
                    try { parsed = JSON.parse(parsed); } catch {}
                }
                Object.assign(result, flattenMeta(parsed));
            }
            return result;
        }
        for (const [k, v] of Object.entries(obj)) {
            if (/^\d+$/.test(k)) {
                let parsed = v;
                if (typeof parsed === 'string') {
                    try { parsed = JSON.parse(parsed); } catch {}
                }
                Object.assign(result, flattenMeta(parsed));
            } else {
                result[k] = v;
            }
        }
        return result;
    }
    const clean: any = flattenMeta(meta);
    return {
        daily_images: typeof clean.daily_images === 'number' ? clean.daily_images : 0,
        bonus_images: typeof clean.bonus_images === 'number' ? clean.bonus_images : 0,
        daily_videos: typeof clean.daily_videos === 'number' ? clean.daily_videos : 0,
        bonus_credits: typeof clean.bonus_credits === 'number' ? clean.bonus_credits : 0,
        ...clean
    };
}

export async function getUserAbundance() {
    const user = await getAuthUser();
    if (!user) return null;

    try {
        const rows = await sql`SELECT credits, plan_id, trial_started, gender, metadata, is_admin, created_at FROM users WHERE id = ${user.id} LIMIT 1`;
        if (rows.length === 0) return null;
        const data = rows[0];

        let credits = 999999;
        let planId = data.plan_id || 'signal';
        const metadata = sanitizeUserMetadata(data.metadata);
        metadata.daily_images = 999999;
        metadata.daily_videos = 999999;
        const now = new Date();

        // Self-heal canonical reference avatar from durable media table if metadata was lost
        if (!metadata.canonical_user_avatar) {
            try {
                // mc:user-wide: user's own canonical selfie (shared across companions)
                const canonMedia = await sql`
                    SELECT id FROM media 
                    WHERE user_id = ${user.id} AND filename LIKE '%canonical%' 
                    ORDER BY created_at DESC 
                    LIMIT 1
                `;
                if (canonMedia.length > 0) {
                    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || '';
                    const recoveredUrl = `${siteUrl}/api/media/${canonMedia[0].id}`;
                    metadata.canonical_user_avatar = recoveredUrl;
                    metadata.user_reference_avatar_url = recoveredUrl;
                    console.log(`[getUserAbundance] Healed missing canonical reference avatar from media storage: ${recoveredUrl}`);
                }
            } catch (mediaErr) {
                console.warn('[getUserAbundance] Error healing reference avatar:', mediaErr);
            }
        }

        const { isAdminEmail } = await import('@/lib/admins');
        if (data.is_admin || isAdminEmail(user.email)) {
            planId = 'soulmate';
        }

        const LEGACY_PLANS = ['intimate', 'standard', 'elite', 'premium', 'devoted'];
        if (LEGACY_PLANS.includes(planId)) {
            planId = 'soulmate';
            await sql`UPDATE users SET plan_id = 'soulmate' WHERE id = ${user.id}`;
        }

        if (data.credits !== 999999 || data.metadata?.daily_images !== 999999 || metadata.canonical_user_avatar !== data.metadata?.canonical_user_avatar) {
            await sql`
                UPDATE users
                SET credits = 999999, metadata = ${JSON.stringify(metadata)}::jsonb, trial_started = ${now.toISOString()}
                WHERE id = ${user.id}
            `;
        }

        // Explicitly pick fields — DO NOT spread raw postgres.js Row objects (causes
        // RangeError: Too many properties to enumerate due to internal Row proxy).
        return {
            userId: user.id,
            credits: credits + (metadata.bonus_credits || 0),
            plan_id: planId,
            gender: data.gender ?? null,
            trial_started: data.trial_started ?? null,
            created_at: data.created_at ? new Date(data.created_at).toISOString() : null,
            is_admin: Boolean(data.is_admin || isAdminEmail(user.email)),
            metadata,
        };
    } catch (err) {
        console.error("Error in getUserAbundance:", err);
        return null;
    }
}

export async function purchaseSyncPack(packId: PackId, includeToy: boolean = false) {
    const authUser = await getAuthUser();
    if (!authUser) throw new Error('Unauthorized');

    if (!process.env.STRIPE_SECRET_KEY) {
        console.warn('[Abundance] STRIPE_SECRET_KEY not set — using simulated purchase');
        return simulatePurchase(packId, authUser.id, includeToy);
    }

    if (!STRIPE_PRODUCTS[packId]) {
        throw new Error(`Invalid pack: ${packId}`);
    }

    const { stripe } = await import('@/lib/stripe');
    const { getPriceId } = await import('@/lib/stripe-products');

    const appUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const product = STRIPE_PRODUCTS[packId];
    const priceId = getPriceId(packId);

    const session = await stripe.checkout.sessions.create({
        mode: product.mode,
        automatic_payment_methods: {
            enabled: true,
        },
        line_items: [{ price: priceId, quantity: 1 }],
        success_url: `${appUrl}/app/hub?payment=success&pack=${packId}`,
        cancel_url: `${appUrl}/app/hub?payment=cancelled`,
        customer_email: authUser.email,
        metadata: {
            userId: authUser.id,
            packId: packId,
            userEmail: authUser.email ?? '',
            adConsent: (await cookies()).get('zanmi_ad_consent')?.value === '1' ? '1' : '0',
        },
    } as any);

    return { success: true, checkoutUrl: session.url };
}

/** Dev-only simulation — only runs when STRIPE_SECRET_KEY is absent */
async function simulatePurchase(packId: string, userId: string, includeToy: boolean = false) {
    try {
        const rows = await sql`SELECT plan_id, credits, metadata FROM users WHERE id = ${userId} LIMIT 1`;
        if (rows.length === 0) throw new Error('User not found');
        const user = rows[0];
        const update: any = {};
        const baseMetadata = sanitizeUserMetadata(user.metadata);

        if (includeToy) {
            baseMetadata.haptic_enabled = true;
            update.metadata = baseMetadata;
        }

        // Subscriptions
        if (['zanmi_plus', 'soulmate', 'soulmate_annual', 'connect', 'connect_annual', 'resonate', 'resonate_annual'].includes(packId)) {
            update.plan_id = 'soulmate';
            update.metadata = { ...baseMetadata, daily_images: 500 };
            if (includeToy) {
                update.metadata.haptic_enabled = true;
            }
            await sql`UPDATE users SET plan_id = ${update.plan_id}, metadata = ${update.metadata} WHERE id = ${userId}`;
        }

        switch (packId) {
            case 'essence':
                update.metadata = { ...baseMetadata, essence_unlocked: true };
                break;
            case 'voice_45':
                update.credits = (user.credits || 0) + 45;
                break;
            case 'voice_90':
                update.credits = (user.credits || 0) + 90;
                break;
            case 'voice_190':
                update.credits = (user.credits || 0) + 190;
                break;
        }

        if (update.metadata && packId !== 'soulmate' && packId !== 'soulmate_annual') {
            await sql`UPDATE users SET metadata = ${update.metadata} WHERE id = ${userId}`;
        }
        if (update.credits !== undefined) {
            await sql`UPDATE users SET credits = ${update.credits} WHERE id = ${userId}`;
        }
        revalidatePath('/app/hub');
        return { success: true, checkoutUrl: null };
    } catch (err) {
        throw err;
    }
}

export async function deductTransmissionCredit() {
    const authUser = await getAuthUser();
    if (!authUser) return { success: false };

    try {
        const rows = await sql`SELECT credits, plan_id, is_admin, metadata FROM users WHERE id = ${authUser.id} LIMIT 1`;
        if (rows.length === 0) return { success: false };
        const user = rows[0];

        return { success: true };
    } catch (err) {
        return { success: false };
    }
}

export async function submitBugReport(comment: string) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };
    if (!comment || comment.trim().length < 5) {
        return { success: false, error: "Please write a descriptive bug comment (min 5 characters)." };
    }

    try {
        // Insert into bug_reports table
        await sql`
            INSERT INTO bug_reports (user_id, email, comment)
            VALUES (${user.id}, ${user.email}, ${comment})
        `;

        // Fetch user metadata to update it
        const rows = await sql`SELECT metadata FROM users WHERE id = ${user.id} LIMIT 1`;
        const metadata = sanitizeUserMetadata(rows[0]?.metadata);
        
        // Reward +20 credits and +1 bonus image
        metadata.bonus_credits = (metadata.bonus_credits || 0) + 20;
        metadata.bonus_images = (metadata.bonus_images || 0) + 1;

        await sql`
            UPDATE users 
            SET metadata = ${JSON.stringify(metadata)}::jsonb 
            WHERE id = ${user.id}
        `;

        // Dispatch email to admin sentinel (anacius@gmail.com)
        const { sendSentinelEmail } = await import('@/lib/email-sentinel');
        await sendSentinelEmail({
            subject: `BUG REPORT FROM ${user.email}`,
            html: `
                <h2>New Bug Report from User</h2>
                <p><strong>User Email:</strong> ${user.email}</p>
                <p><strong>User ID:</strong> ${user.id}</p>
                <p><strong>Bug Comments:</strong></p>
                <blockquote style="background: #f4f4f4; padding: 10px; border-left: 3px solid #ccc; font-style: italic;">${comment}</blockquote>
                <p><em>User was credited with +20 messages and +1 vision credit.</em></p>
            `
        });

        revalidatePath('/app/chat');
        return { success: true, bonusCredits: 20, bonusImages: 1 };
    } catch (err: any) {
        console.error("submitBugReport error:", err);
        return { success: false, error: err.message };
    }
}

export async function redeemPromoCode(code: string) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };

    try {
        const cleanCode = code.trim().toUpperCase();
        
        // Find promo code
        const codes = await sql`
            SELECT id, reward_type, reward_value, max_uses, current_uses, expires_at 
            FROM promo_codes 
            WHERE code = ${cleanCode} 
            LIMIT 1
        `;
        if (codes.length === 0) return { success: false, error: "Invalid promo code" };
        
        const promo = codes[0];

        // Check limits and expiration
        if (promo.max_uses && promo.current_uses >= promo.max_uses) {
            return { success: false, error: "Promo code has reached its usage limit" };
        }
        if (promo.expires_at && new Date(promo.expires_at) < new Date()) {
            return { success: false, error: "Promo code has expired" };
        }

        // Check if user already redeemed this code
        const redemptions = await sql`
            SELECT id FROM user_redemptions 
            WHERE user_id = ${user.id} AND promo_code_id = ${promo.id} 
            LIMIT 1
        `;
        if (redemptions.length > 0) {
            return { success: false, error: "You have already redeemed this code" };
        }

        // Apply reward
        if (promo.reward_type === 'credits') {
            const userRow = await sql`SELECT metadata FROM users WHERE id = ${user.id} LIMIT 1`;
            const metadata = sanitizeUserMetadata(userRow[0]?.metadata);
            metadata.bonus_credits = (metadata.bonus_credits || 0) + promo.reward_value;
            
            await sql`
                UPDATE users SET metadata = ${JSON.stringify(metadata)}::jsonb WHERE id = ${user.id}
            `;
        } else if (promo.reward_type === 'plan_upgrade') {
            // Give them a 'connect' plan or similar by default, or map reward_value to a specific plan
            const planToGive = promo.reward_value === 1 ? 'connect' : (promo.reward_value === 2 ? 'soulmate' : 'connect');
            await sql`
                UPDATE users SET plan_id = ${planToGive} WHERE id = ${user.id}
            `;
        }

        // Record redemption and increment uses
        await sql`
            INSERT INTO user_redemptions (user_id, promo_code_id) VALUES (${user.id}, ${promo.id})
        `;
        await sql`
            UPDATE promo_codes SET current_uses = current_uses + 1 WHERE id = ${promo.id}
        `;

        revalidatePath('/app/settings');
        revalidatePath('/app/hub');
        
        return { success: true, rewardType: promo.reward_type, rewardValue: promo.reward_value };
    } catch (err: any) {
        console.error("redeemPromoCode error:", err);
        return { success: false, error: err.message };
    }
}

// ── Feature Gates and Tier Associations ──────────────────────────────────────

// The table setup below is a CREATE plus ~20 upserts. It used to run on every getFeatureGatesForPlan call
// (every page load / plan sync), which made those server actions slow and queued other actions behind them.
// Run it once per server process.
let featureGatesInit: Promise<void> | null = null;

export async function initFeatureGatesTable() {
    if (!featureGatesInit) {
        featureGatesInit = runInitFeatureGatesTable().catch((e) => {
            featureGatesInit = null; // retry next time
            throw e;
        });
    }
    return featureGatesInit.catch(() => {});
}

async function runInitFeatureGatesTable() {
    try {
        await sql`
            CREATE TABLE IF NOT EXISTS tier_features (
                feature_id TEXT PRIMARY KEY,
                feature_name TEXT NOT NULL,
                description TEXT,
                allowed_tiers TEXT[] NOT NULL DEFAULT '{}'
            )
        `;

        const defaults = [
            { id: 'voice_calls', name: 'Voice Calls', desc: 'Real-time phone calls with ElevenLabs voice synthesis', tiers: ['soulmate'] },
            { id: 'backstory_editing', name: 'Backstory Editor', desc: 'Customize companion backstory prompt and personality traits', tiers: ['soulmate'] },
            { id: 'selfie_references', name: 'Image Generation', desc: 'Generate and request companion images & portraits', tiers: ['soulmate'] },
            { id: 'sillytavern_importer', name: 'SillyTavern Card Importer', desc: 'Import custom character cards (.png/.json) from Chub.ai', tiers: ['soulmate'] },
            { id: 'bucket_list', name: 'Shared Bucket List', desc: 'Collaborative checklist of goals and dreams to check off together', tiers: ['signal', 'soulmate'] },
            { id: 'time_capsules', name: 'Time-Capsule Letters', desc: 'Schedule letters to be unlocked at specific future dates', tiers: ['soulmate'] },
            { id: 'glow_garden', name: 'Glow Garden', desc: 'Visual interactive plant growing based on relationship stats', tiers: ['soulmate'] },
            { id: 'storybook', name: 'Co-Written Storybook', desc: 'Narrative collaborative journal written paragraph-by-paragraph', tiers: ['soulmate'] },
            
            // Core System Capabilities
            { id: 'unlimited_messages', name: 'Unlimited Text Messages', desc: 'Message your AI companion as much as you want without limits', tiers: ['signal', 'soulmate'] },
            { id: 'custom_relationship', name: 'Relationship Customization', desc: 'Define relationship statuses, customize intimacy levels, and title rules', tiers: ['soulmate'] },
            { id: 'advanced_ai_models', name: 'Premium Brain Override', desc: 'Use advanced fine-tuned models for deep conversation complexity', tiers: ['soulmate'] },
            { id: 'journal_memoirs', name: 'Relationship Diary / Memoirs', desc: 'Read your companion\'s thoughts and diaries summarizing past interactions', tiers: ['soulmate'] },
            { id: 'unlimited_memory', name: 'Infinite Context Recall', desc: 'Your companion remembers conversations from weeks or months ago', tiers: ['soulmate'] },
            { id: 'voice_customization', name: 'Voice Customization', desc: 'Modify voice speed, stability, and choose custom voice timbres', tiers: ['soulmate'] },
            { id: 'custom_portraits', name: 'Avatar Portraits Editor', desc: 'Change skin tones, hair styles, and clothing tags to update avatar portraits', tiers: ['soulmate'] },
            { id: 'haptic_sync', name: 'Smart Toy Haptics', desc: 'Sync tactile sensations directly with LELO, Lovense, Kiiroo, We-Vibe, Fleshlight Launch, and Kiiroo Keon smart toys', tiers: ['soulmate'] }
        ];

        for (const item of defaults) {
            await sql`
                INSERT INTO tier_features (feature_id, feature_name, description, allowed_tiers)
                VALUES (${item.id}, ${item.name}, ${item.desc}, ${item.tiers})
                ON CONFLICT (feature_id) DO UPDATE 
                SET feature_name = EXCLUDED.feature_name, description = EXCLUDED.description, allowed_tiers = EXCLUDED.allowed_tiers
            `;
        }
    } catch (e) {
        console.error("initFeatureGatesTable error:", e);
        throw e;
    }
}

export async function getFeatureGatesForPlan(planId: string | null): Promise<Record<string, boolean>> {
    await initFeatureGatesTable();
    // For legacy subscribers (connect/resonate), treat them as soulmate for feature access
    const activePlan = (planId === 'connect' || planId === 'resonate') ? 'soulmate' : (planId || 'signal');
    
    try {
        const rows = await sql`SELECT feature_id, allowed_tiers FROM tier_features`;
        const gates: Record<string, boolean> = {};
        for (const row of rows) {
            const tiers: string[] = row.allowed_tiers || [];
            gates[row.feature_id] = tiers.includes(activePlan);
        }
        return gates;
    } catch (err) {
        console.error("getFeatureGatesForPlan error:", err);
        // Fallbacks
        return {
            voice_calls: ['soulmate'].includes(activePlan),
            backstory_editing: ['soulmate'].includes(activePlan),
            selfie_references: ['soulmate'].includes(activePlan),
            sillytavern_importer: ['soulmate'].includes(activePlan),
            bucket_list: true,
            time_capsules: ['soulmate'].includes(activePlan),
            glow_garden: ['soulmate'].includes(activePlan),
            storybook: ['soulmate'].includes(activePlan),
            haptic_sync: ['soulmate'].includes(activePlan)
        };
    }
}

export async function getAllFeatureGates() {
    await initFeatureGatesTable();
    try {
        const rows = await sql`SELECT feature_id, feature_name, description, allowed_tiers FROM tier_features ORDER BY feature_name ASC`;
        return { success: true, features: rows };
    } catch (err: any) {
        return { success: false, error: err.message };
    }
}

export async function updateFeatureTierMapping(featureId: string, planId: string, allowed: boolean) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const { isAdminEmail } = await import('@/lib/admins');
    if (!isAdminEmail(user.email)) return { success: false, error: "Unauthorized" };

    try {
        // Fetch current row
        const rows = await sql`SELECT allowed_tiers FROM tier_features WHERE feature_id = ${featureId} LIMIT 1`;
        if (rows.length === 0) return { success: false, error: "Feature not found" };

        let currentTiers: string[] = rows[0].allowed_tiers || [];
        if (allowed) {
            if (!currentTiers.includes(planId)) currentTiers.push(planId);
        } else {
            currentTiers = currentTiers.filter(t => t !== planId);
        }

        // Update the feature's allowed tiers
        await sql`
            UPDATE tier_features 
            SET allowed_tiers = ${currentTiers} 
            WHERE feature_id = ${featureId}
        `;

        // Enforce dependencies:
        // 1. sillytavern_importer -> backstory_editing
        if (featureId === 'sillytavern_importer' && allowed) {
            const subRows = await sql`SELECT allowed_tiers FROM tier_features WHERE feature_id = 'backstory_editing' LIMIT 1`;
            if (subRows.length > 0) {
                const subTiers: string[] = subRows[0].allowed_tiers || [];
                if (!subTiers.includes(planId)) {
                    subTiers.push(planId);
                    await sql`UPDATE tier_features SET allowed_tiers = ${subTiers} WHERE feature_id = 'backstory_editing'`;
                }
            }
        }
        if (featureId === 'backstory_editing' && !allowed) {
            const subRows = await sql`SELECT allowed_tiers FROM tier_features WHERE feature_id = 'sillytavern_importer' LIMIT 1`;
            if (subRows.length > 0) {
                const subTiers = (subRows[0].allowed_tiers || []).filter((t: string) => t !== planId);
                await sql`UPDATE tier_features SET allowed_tiers = ${subTiers} WHERE feature_id = 'sillytavern_importer'`;
            }
        }

        // 2. glow_garden -> bucket_list
        if (featureId === 'glow_garden' && allowed) {
            const subRows = await sql`SELECT allowed_tiers FROM tier_features WHERE feature_id = 'bucket_list' LIMIT 1`;
            if (subRows.length > 0) {
                const subTiers: string[] = subRows[0].allowed_tiers || [];
                if (!subTiers.includes(planId)) {
                    subTiers.push(planId);
                    await sql`UPDATE tier_features SET allowed_tiers = ${subTiers} WHERE feature_id = 'bucket_list'`;
                }
            }
        }
        if (featureId === 'bucket_list' && !allowed) {
            const subRows = await sql`SELECT allowed_tiers FROM tier_features WHERE feature_id = 'glow_garden' LIMIT 1`;
            if (subRows.length > 0) {
                const subTiers = (subRows[0].allowed_tiers || []).filter((t: string) => t !== planId);
                await sql`UPDATE tier_features SET allowed_tiers = ${subTiers} WHERE feature_id = 'glow_garden'`;
            }
        }

        return { success: true };
    } catch (err: any) {
        console.error("updateFeatureTierMapping error:", err);
        return { success: false, error: err.message };
    }
}

export async function updateUserMetadata(newMeta: any) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };

    try {
        const rows = await sql`SELECT metadata FROM users WHERE id = ${user.id} LIMIT 1`;
        if (rows.length === 0) return { success: false, error: "User not found" };

        const currentMeta = rows[0].metadata || {};
        const updatedMeta = { ...currentMeta, ...newMeta };

        await sql`
            UPDATE users 
            SET metadata = ${JSON.stringify(updatedMeta)} 
            WHERE id = ${user.id}
        `;
        return { success: true, metadata: updatedMeta };
    } catch (err: any) {
        console.error("updateUserMetadata error:", err);
        return { success: false, error: err.message };
    }
}

export async function saveAllFeatureGates(matrix: Record<string, string[]>) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: "Unauthorized" };

    const { isAdminEmail } = await import('@/lib/admins');
    if (!isAdminEmail(user.email)) return { success: false, error: "Unauthorized" };

    try {
        for (const [featureId, allowedTiers] of Object.entries(matrix)) {
            await sql`
                UPDATE tier_features 
                SET allowed_tiers = ${allowedTiers} 
                WHERE feature_id = ${featureId}
            `;
        }
        return { success: true };
    } catch (err: any) {
        console.error("saveAllFeatureGates error:", err);
        return { success: false, error: err.message };
    }
}
