import 'server-only';
// Internal (non-action) readers for app config stored in system_settings.
// These are NOT server actions: a "use server" export is callable by any client, so the
// exported admin.ts getters stay behind requireAdminAuth(). App code that runs for regular
// users (chat, image generation, voice) reads config through these instead.
import { sql } from '@/lib/db';
import type { FreeUserCostConfig, ImageEnginesConfig } from '@/actions/admin';

export async function readSystemSetting(key: string, defaultValue: any): Promise<any> {
    try {
        const rows = await sql`SELECT value FROM system_settings WHERE key = ${key}`;
        if (rows.length > 0) {
            return rows[0].value;
        }
    } catch (e) {
        try {
            await sql`CREATE TABLE IF NOT EXISTS system_settings (key VARCHAR PRIMARY KEY, value JSONB NOT NULL)`;
            await sql`INSERT INTO system_settings (key, value) VALUES (${key}, ${JSON.stringify(defaultValue)}) ON CONFLICT DO NOTHING`;
        } catch (initErr) {
            console.error("Failed to initialize system_settings table:", initErr);
        }
    }
    return defaultValue;
}

export async function readFreeUserCostConfig(): Promise<FreeUserCostConfig> {
    try {
        const val = await readSystemSetting('free_user_cost_config', {
            free_image_quality_mode: 'standard',
            free_daily_image_limit: 0,
            free_daily_message_limit: 0,
            free_image_cooldown_seconds: 0,
            free_video_allowed: false,
            free_lifetime_image_limit: 0,
            free_voice_calls_allowed: false,
            free_daily_voice_minutes: 3,
            free_explicit_text_allowed: true,
            free_max_intimacy_phase: 3,
            free_custom_avatar_allowed: false,
            free_max_memories: 20,
            free_daily_voice_notes: 2,
            free_chronicle_allowed: true,
            free_novita_allowed: false,
            free_novita_explicit_image_limit: 1,
        });
        if (typeof val === 'string') {
            try { return JSON.parse(val); } catch {}
        }
        return {
            free_image_quality_mode: val?.free_image_quality_mode || 'standard',
            free_daily_image_limit: val?.free_daily_image_limit ?? 0,
            free_daily_message_limit: val?.free_daily_message_limit ?? 0,
            free_image_cooldown_seconds: val?.free_image_cooldown_seconds ?? 0,
            free_video_allowed: val?.free_video_allowed ?? false,
            free_lifetime_image_limit: val?.free_lifetime_image_limit ?? 0,
            free_voice_calls_allowed: val?.free_voice_calls_allowed ?? false,
            free_daily_voice_minutes: val?.free_daily_voice_minutes ?? 3,
            free_explicit_text_allowed: val?.free_explicit_text_allowed ?? true,
            free_max_intimacy_phase: val?.free_max_intimacy_phase ?? 3,
            free_custom_avatar_allowed: val?.free_custom_avatar_allowed ?? false,
            free_max_memories: val?.free_max_memories ?? 20,
            free_daily_voice_notes: val?.free_daily_voice_notes ?? 2,
            free_chronicle_allowed: val?.free_chronicle_allowed ?? true,
            free_novita_allowed: val?.free_novita_allowed ?? false,
            free_novita_explicit_image_limit: val?.free_novita_explicit_image_limit ?? 1,
        };
    } catch (e) {
        return {
            free_image_quality_mode: 'standard',
            free_daily_image_limit: 0,
            free_daily_message_limit: 0,
            free_image_cooldown_seconds: 0,
            free_video_allowed: false,
            free_lifetime_image_limit: 0,
            free_voice_calls_allowed: false,
            free_daily_voice_minutes: 3,
            free_explicit_text_allowed: true,
            free_max_intimacy_phase: 3,
            free_custom_avatar_allowed: false,
            free_max_memories: 20,
            free_daily_voice_notes: 2,
            free_chronicle_allowed: true,
            free_novita_allowed: false,
            free_novita_explicit_image_limit: 1,
        };
    }
}

export async function readImageEnginesConfig(): Promise<ImageEnginesConfig> {
    const defaultConfig: ImageEnginesConfig = {
        gemini_enabled: false,
        novita_enabled: true,
        fal_enabled: true,
        civitai_enabled: true,
        prodia_enabled: true,
        runpod_enabled: true,
        deepinfra_enabled: true,
        segmind_enabled: true,
        modelslab_enabled: true,
        primary_engine: 'modelslab'
    };
    try {
        const val = await readSystemSetting('image_engines_config', defaultConfig);
        if (typeof val === 'string') {
            return { ...defaultConfig, ...JSON.parse(val) };
        }
        return { ...defaultConfig, ...(val || {}) };
    } catch (e) {
        return defaultConfig;
    }
}

export async function readTemporaryPremiumConfig(): Promise<{ enabled: boolean; expires_at: string | null }> {
    try {
        const val = await readSystemSetting('temporary_premium', { enabled: false, expires_at: null });
        if (typeof val === 'string') {
            return JSON.parse(val);
        }
        return val || { enabled: false, expires_at: null };
    } catch (e) {
        return { enabled: false, expires_at: null };
    }
}
