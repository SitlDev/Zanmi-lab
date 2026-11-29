'use server';

import { sql } from '@/lib/db';
import { activePartnerIdSql } from '@/lib/active-companion';
import { getAuthUser } from '@/lib/session';
import { isAdminEmail } from '@/lib/admins';

export interface CompanionCapability {
    name: string;
    description: string;
    instructions: string;
    grantedAt: string;
}

export interface ProjectFeatureInput {
    featureId: string;
    featureName: string;
    description: string;
    allowedTiers?: string[];
    technicalSpec?: string;
    category?: string;
}

/**
 * Initializes the project_features table if it doesn't already exist.
 */
export async function initProjectFeaturesTable() {
    try {
        await sql`
            CREATE TABLE IF NOT EXISTS project_features (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                feature_id TEXT UNIQUE NOT NULL,
                feature_name TEXT NOT NULL,
                description TEXT,
                category TEXT DEFAULT 'general',
                allowed_tiers TEXT[] DEFAULT ARRAY['soulmate'],
                technical_spec TEXT,
                status TEXT DEFAULT 'active',
                created_by TEXT,
                created_at TIMESTAMPTZ DEFAULT now()
            )
        `;
    } catch (err) {
        console.error('[ProjectFeatures] Error initializing table:', err);
    }
}

/**
 * Conversationally expands the companion's capabilities.
 * Strictly restricted to verified admins.
 */
export async function expandCompanionCapability({
    name,
    description,
    instructions
}: {
    name: string;
    description?: string;
    instructions: string;
}) {
    const user = await getAuthUser();
    if (!user || !user.id) {
        return { success: false, error: 'Unauthorized' };
    }

    let isAdmin = isAdminEmail(user.email);
    if (!isAdmin) {
        const uRows = await sql`SELECT is_admin FROM users WHERE id = ${user.id} LIMIT 1`;
        isAdmin = Boolean(uRows[0]?.is_admin);
    }
    if (!isAdmin) {
        return { success: false, error: 'Unauthorized: Only administrators can expand companion capabilities.' };
    }

    try {
        const partnerRows = await sql`
            SELECT id, dynamic_profile 
            FROM partners 
            WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} 
            LIMIT 1
        `;

        if (partnerRows.length === 0) {
            return { success: false, error: 'Companion not found' };
        }

        const partner = partnerRows[0];
        let dynamicProfile: any = partner.dynamic_profile || {};
        if (typeof dynamicProfile === 'string') {
            try {
                dynamicProfile = JSON.parse(dynamicProfile);
            } catch {
                dynamicProfile = {};
            }
        }

        const capabilities: CompanionCapability[] = Array.isArray(dynamicProfile.capabilities) 
            ? dynamicProfile.capabilities 
            : [];

        const cleanName = name.trim();
        const existingIdx = capabilities.findIndex(c => c.name.toLowerCase() === cleanName.toLowerCase());
        const newCap: CompanionCapability = {
            name: cleanName,
            description: description?.trim() || cleanName,
            instructions: instructions.trim(),
            grantedAt: new Date().toISOString()
        };

        if (existingIdx >= 0) {
            capabilities[existingIdx] = newCap;
        } else {
            capabilities.push(newCap);
        }

        dynamicProfile.capabilities = capabilities;

        await sql`
            UPDATE partners 
            SET dynamic_profile = ${dynamicProfile} 
            WHERE id = ${partner.id}
        `;

        return {
            success: true,
            capability: newCap,
            capabilities
        };
    } catch (err: any) {
        console.error('[Companion Capability Error]:', err);
        return { success: false, error: err?.message || 'Failed to expand companion capability' };
    }
}

/**
 * Allows the companion to add a new feature to this project upon Admin's request.
 * Gated strictly to admins. Automatically registers to tier_features (for Admin Dashboard)
 * and project_features (for persistent project specs).
 */
export async function addProjectFeatureFromAdmin({
    featureId,
    featureName,
    description,
    allowedTiers = ['soulmate'],
    technicalSpec = '',
    category = 'companion'
}: ProjectFeatureInput) {
    const user = await getAuthUser();
    if (!user || !user.id) {
        return { success: false, error: 'Unauthorized' };
    }

    let isAdmin = isAdminEmail(user.email);
    if (!isAdmin) {
        const uRows = await sql`SELECT is_admin FROM users WHERE id = ${user.id} LIMIT 1`;
        isAdmin = Boolean(uRows[0]?.is_admin);
    }
    if (!isAdmin) {
        return { success: false, error: 'Unauthorized: Only the project administrator can request feature additions.' };
    }

    try {
        await initProjectFeaturesTable();

        const cleanId = featureId
            .toLowerCase()
            .replace(/[^a-z0-9_]/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_+|_+$/g, '') || `feat_${Date.now()}`;

        const cleanName = featureName.trim() || cleanId;
        const cleanDesc = description.trim() || 'New feature added based on Admin request.';
        const validTiers = allowedTiers.length > 0 ? allowedTiers : ['soulmate'];

        // 1. Sync with tier_features table so it appears in Admin Dynamic Feature Gates
        try {
            await sql`
                INSERT INTO tier_features (feature_id, feature_name, description, allowed_tiers)
                VALUES (${cleanId}, ${cleanName}, ${cleanDesc}, ${validTiers})
                ON CONFLICT (feature_id) DO UPDATE 
                SET feature_name = EXCLUDED.feature_name, 
                    description = EXCLUDED.description, 
                    allowed_tiers = EXCLUDED.allowed_tiers
            `;
        } catch (tierErr) {
            console.warn('[ProjectFeatures] Warning syncing with tier_features:', tierErr);
        }

        // 2. Persist to project_features table with technical specification
        await sql`
            INSERT INTO project_features (
                feature_id, feature_name, description, category, allowed_tiers, technical_spec, created_by
            )
            VALUES (
                ${cleanId}, ${cleanName}, ${cleanDesc}, ${category}, ${validTiers}, ${technicalSpec}, ${user.email}
            )
            ON CONFLICT (feature_id) DO UPDATE 
            SET feature_name = EXCLUDED.feature_name,
                description = EXCLUDED.description,
                category = EXCLUDED.category,
                allowed_tiers = EXCLUDED.allowed_tiers,
                technical_spec = EXCLUDED.technical_spec,
                created_at = now()
        `;

        return {
            success: true,
            feature: {
                featureId: cleanId,
                featureName: cleanName,
                description: cleanDesc,
                allowedTiers: validTiers,
                technicalSpec,
                category
            }
        };
    } catch (err: any) {
        console.error('[Add Project Feature Error]:', err);
        return { success: false, error: err?.message || 'Failed to add project feature' };
    }
}

/**
 * Retrieves the companion's active admin-granted capabilities.
 */
export async function getCompanionCapabilities() {
    const user = await getAuthUser();
    if (!user || !user.id) return [];

    try {
        const rows = await sql`
            SELECT dynamic_profile 
            FROM partners 
            WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} 
            LIMIT 1
        `;

        if (rows.length === 0) return [];
        let profile = rows[0].dynamic_profile;
        if (typeof profile === 'string') {
            try { profile = JSON.parse(profile); } catch { profile = {}; }
        }
        return Array.isArray(profile?.capabilities) ? (profile.capabilities as CompanionCapability[]) : [];
    } catch (err) {
        console.warn('[Get Capabilities Error]:', err);
        return [];
    }
}
