'use server';

import { sql } from '@/lib/db';
import { activePartnerIdSql } from '@/lib/active-companion';
import { getAuthUser } from '@/lib/session';
import { readSystemSetting as getSystemSetting } from '@/lib/system-settings';

import {
    detectLocationAccent,
    REGIONAL_VOICES,
    AGE_VOICES,
} from '@/utils/voiceLocations';

export async function getVoiceIdForRegion(gender: 'f'|'m'|'nb', residence?: string, age?: number): Promise<string> {
    const customVoice = await getSystemSetting(`elevenlabs_voice_${gender}`, '');
    if (customVoice && customVoice.trim()) {
        return customVoice.trim();
    }

    const locInfo = detectLocationAccent(residence);
    const region = locInfo.region;
    const ageGroup = !age || age < 26 ? 'young' : age < 40 ? 'prime' : age < 55 ? 'mature' : 'distinguished';

    // 1. Try exact age + region match
    const ageVoiceMap = AGE_VOICES[ageGroup]?.[region];
    if (ageVoiceMap?.[gender]) {
        return ageVoiceMap[gender];
    }

    // 2. Try regional default
    if (REGIONAL_VOICES[region]?.[gender]) {
        return REGIONAL_VOICES[region][gender];
    }

    // 3. Try age + US general match
    const fallbackAgeMap = AGE_VOICES[ageGroup]?.['us_general'] || AGE_VOICES[ageGroup]?.['american'];
    if (fallbackAgeMap?.[gender]) {
        return fallbackAgeMap[gender];
    }

    // 4. Default baseline
    return REGIONAL_VOICES['us_general']?.[gender] || REGIONAL_VOICES['american'][gender];
}

// ─── ElevenLabs Voice Design (AI Voice Generation from Demographics) ─────────────
// lib/companion-voice holds the pure helpers (description, fingerprint, preset check) and the ElevenLabs calls.

type VoicePartnerRow = {
    id: string; name?: string; age?: number; avatar_gender?: string; residence?: string;
    temperament?: string; style?: string; voice_id?: string | null; voice_source?: string | null; voice_fingerprint?: string | null;
};

function genderOf(raw?: string | null): 'f' | 'm' | 'nb' {
    const g = (raw || '').toLowerCase();
    if (g === 'm' || g === 'male' || g.startsWith('m')) return 'm';
    if (g === 'nb' || g === 'nonbinary' || g.startsWith('n')) return 'nb';
    return 'f';
}

async function ensureVoiceColumns() {
    try {
        await sql`ALTER TABLE partners ADD COLUMN IF NOT EXISTS voice_source text`;
        await sql`ALTER TABLE partners ADD COLUMN IF NOT EXISTS voice_fingerprint text`;
    } catch {}
}

/** Remove a voice we created in ElevenLabs once nothing uses it (stock/preset voices are never touched). */
async function retireDesignedVoice(voiceId: string | null | undefined, exceptPartnerId: string) {
    if (!voiceId) return;
    const { isPresetVoiceId, deleteElevenLabsVoice } = await import('@/lib/companion-voice');
    const customF = await getSystemSetting('elevenlabs_voice_f', '');
    const customM = await getSystemSetting('elevenlabs_voice_m', '');
    const customNb = await getSystemSetting('elevenlabs_voice_nb', '');
    if (isPresetVoiceId(voiceId, [customF, customM, customNb])) return;
    try {
        const stillUsed = await sql`SELECT 1 FROM partners WHERE voice_id = ${voiceId} AND id <> ${exceptPartnerId} LIMIT 1`;
        if (stillUsed.length) return;
    } catch { return; }
    await deleteElevenLabsVoice(voiceId);
}

async function saveVoice(partnerId: string, voiceId: string, source: 'designed' | 'picked' | 'preset', fingerprint: string, previousVoiceId?: string | null) {
    await ensureVoiceColumns();
    await sql`UPDATE partners SET voice_id = ${voiceId}, voice_source = ${source}, voice_fingerprint = ${fingerprint} WHERE id = ${partnerId}`;
    if (previousVoiceId && previousVoiceId !== voiceId) {
        retireDesignedVoice(previousVoiceId, partnerId).catch(() => {});
    }
}

export async function generateCompanionVoiceDesign(params: {
    partnerId?: string;
    name?: string;
    age?: number;
    residence?: string;
    gender?: 'f' | 'm' | 'nb';
    temperament?: string;
    style?: string;
}): Promise<{ success: boolean; voiceId?: string; error?: string; source: 'voice-design' | 'matrix' }> {
    const { buildVoiceDescription, voiceFingerprint, designVoicePreviews, createVoiceFromPreview } = await import('@/lib/companion-voice');
    const gender = params.gender || 'f';
    const age = params.age || 25;
    const residence = params.residence || 'New York, USA';
    const name = params.name || 'Companion';
    const inputs = { age, gender, residence, temperament: params.temperament, style: params.style };
    const fingerprint = voiceFingerprint(inputs);
    const description = buildVoiceDescription(inputs, detectLocationAccent(residence));

    let previousVoiceId: string | null = null;
    if (params.partnerId) {
        try {
            const rows = await sql`SELECT voice_id FROM partners WHERE id = ${params.partnerId} LIMIT 1`;
            previousVoiceId = rows[0]?.voice_id || null;
        } catch {}
    }

    try {
        console.log(`[VoiceDesign] Designing voice: "${description}"`);
        const previews = await designVoicePreviews(description, name);
        if (previews.length) {
            const voiceId = await createVoiceFromPreview(previews[0].generatedVoiceId, `${name} (${age}, ${residence.split(',')[0].trim()})`, description);
            console.log(`[VoiceDesign] Created voice ${voiceId}`);
            if (params.partnerId) await saveVoice(params.partnerId, voiceId, 'designed', fingerprint, previousVoiceId);
            return { success: true, voiceId, source: 'voice-design' };
        }
    } catch (e: any) {
        console.warn('[VoiceDesign] Voice Design failed, using preset list:', e?.message);
    }

    const matrixVoiceId = await getVoiceIdForRegion(gender, residence, age);
    if (params.partnerId) {
        try {
            await saveVoice(params.partnerId, matrixVoiceId, 'preset', fingerprint, previousVoiceId);
        } catch (dbErr) {
            console.warn('[VoiceDesign] Failed to save fallback voice to DB:', dbErr);
        }
    }
    return { success: true, voiceId: matrixVoiceId, source: 'matrix' };
}

/**
 * Called after any profile save. Redesigns the voice only when it has none, or when it was auto-designed
 * (or a preset) and age / gender / home / personality / style changed. A voice the user picked is kept.
 */
export async function refreshCompanionVoiceIfNeeded(partnerId: string): Promise<'kept' | 'redesigned'> {
    const { voiceFingerprint } = await import('@/lib/companion-voice');
    await ensureVoiceColumns();
    const rows = await sql`SELECT id, name, age, avatar_gender, residence, temperament, style, voice_id, voice_source, voice_fingerprint FROM partners WHERE id = ${partnerId} LIMIT 1` as VoicePartnerRow[];
    const p = rows[0];
    if (!p) return 'kept';
    const gender = genderOf(p.avatar_gender);
    const inputs = { age: p.age || 25, gender, residence: p.residence || 'New York, USA', temperament: p.temperament, style: p.style };
    const fp = voiceFingerprint(inputs);
    if (p.voice_id) {
        if (p.voice_source === 'picked') return 'kept';
        // Rows from before voice_source existed: keep the voice and record the current inputs.
        if (!p.voice_fingerprint) {
            await sql`UPDATE partners SET voice_fingerprint = ${fp}, voice_source = COALESCE(voice_source, 'designed') WHERE id = ${partnerId}`;
            return 'kept';
        }
        if (p.voice_fingerprint === fp) return 'kept';
    }
    if (!p.residence) {
        if (!p.voice_id) await saveVoice(partnerId, await getVoiceIdForRegion(gender, undefined, p.age), 'preset', fp);
        return 'redesigned';
    }
    await generateCompanionVoiceDesign({ partnerId, name: p.name, age: p.age, residence: p.residence, gender, temperament: p.temperament, style: p.style });
    return 'redesigned';
}

// ─── Voice picker (Settings): hear 3 designed voices, keep one ──────────────────
const pendingPreviews = new Map<string, { ids: Set<string>; description: string; at: number }>();
const previewCalls = new Map<string, number[]>();
const PREVIEW_LIMIT_PER_HOUR = 8;

async function activeVoicePartner(userId: string): Promise<VoicePartnerRow | null> {
    const rows = await sql`SELECT id, name, age, avatar_gender, residence, temperament, style, voice_id FROM partners WHERE user_id = ${userId} AND id = ${activePartnerIdSql(userId)} LIMIT 1` as VoicePartnerRow[];
    return rows[0] || null;
}

export async function previewCompanionVoices(note?: string): Promise<{ success: boolean; error?: string; previews?: { id: string; audio: string }[] }> {
    const user = await getAuthUser();
    if (!user) return { success: false, error: 'Please sign in.' };
    const { userHasVoiceAccess } = await import('@/lib/voice-access-server');
    if (!(await userHasVoiceAccess(user.id))) return { success: false, error: 'Choosing a voice is a Zanmi+ feature.' };

    const now = Date.now();
    const recent = (previewCalls.get(user.id) || []).filter(t => now - t < 3600_000);
    if (recent.length >= PREVIEW_LIMIT_PER_HOUR) return { success: false, error: 'That’s a lot of voices for one hour. Try again a bit later.' };

    const partner = await activeVoicePartner(user.id);
    if (!partner) return { success: false, error: 'No companion found.' };

    const { buildVoiceDescription, designVoicePreviews, cleanVoiceNote } = await import('@/lib/companion-voice');
    const gender = genderOf(partner.avatar_gender);
    const residence = partner.residence || 'New York, USA';
    const description = buildVoiceDescription(
        { age: partner.age || 25, gender, residence, temperament: partner.temperament, style: partner.style, note: cleanVoiceNote(note) },
        detectLocationAccent(residence),
    );
    try {
        recent.push(now);
        previewCalls.set(user.id, recent);
        const previews = await designVoicePreviews(description, partner.name || 'Companion');
        if (!previews.length) return { success: false, error: 'No voices came back. Try again.' };
        pendingPreviews.set(user.id, { ids: new Set(previews.map(p => p.generatedVoiceId)), description, at: now });
        return {
            success: true,
            previews: previews.map(p => ({ id: p.generatedVoiceId, audio: `data:${p.mediaType || 'audio/mpeg'};base64,${p.audioBase64}` })),
        };
    } catch (e: any) {
        console.warn('[VoicePicker] preview failed:', e?.message);
        return { success: false, error: 'Couldn’t make voices right now. Try again in a minute.' };
    }
}

export async function chooseCompanionVoice(generatedVoiceId: string): Promise<{ success: boolean; error?: string; voiceId?: string }> {
    const user = await getAuthUser();
    if (!user) return { success: false, error: 'Please sign in.' };
    const { userHasVoiceAccess } = await import('@/lib/voice-access-server');
    if (!(await userHasVoiceAccess(user.id))) return { success: false, error: 'Choosing a voice is a Zanmi+ feature.' };

    const pending = pendingPreviews.get(user.id);
    if (!pending || !pending.ids.has(generatedVoiceId) || Date.now() - pending.at > 3600_000) {
        return { success: false, error: 'Those samples expired. Tap "Hear voices" again.' };
    }
    const partner = await activeVoicePartner(user.id);
    if (!partner) return { success: false, error: 'No companion found.' };

    const { createVoiceFromPreview, voiceFingerprint } = await import('@/lib/companion-voice');
    try {
        const gender = genderOf(partner.avatar_gender);
        const residence = partner.residence || 'New York, USA';
        const voiceId = await createVoiceFromPreview(generatedVoiceId, `${partner.name || 'Companion'} (picked)`, pending.description);
        const fp = voiceFingerprint({ age: partner.age || 25, gender, residence, temperament: partner.temperament, style: partner.style });
        await saveVoice(partner.id, voiceId, 'picked', fp, partner.voice_id);
        pendingPreviews.delete(user.id);
        console.log(`[VoicePicker] user ${user.id} picked voice ${voiceId} for partner ${partner.id}`);
        return { success: true, voiceId };
    } catch (e: any) {
        console.warn('[VoicePicker] create failed:', e?.message);
        return { success: false, error: 'Couldn’t save that voice. Try again.' };
    }
}

// ─── Exported Action to Generate or Refresh Companion Voice ──────────────────────
export async function generateVoiceForCompanion(partnerId?: string, forceRegenerate?: boolean) {
    const user = await getAuthUser();
    if (!user) return { success: false, error: 'Unauthorized' };

    try {
        const partnerRows = partnerId
            ? await sql`SELECT id, name, age, avatar_gender, residence, temperament, style, voice_id FROM partners WHERE id = ${partnerId} AND user_id = ${user.id} LIMIT 1`
            : await sql`SELECT id, name, age, avatar_gender, residence, temperament, style, voice_id FROM partners WHERE user_id = ${user.id} AND id = ${activePartnerIdSql(user.id)} LIMIT 1`;

        if (!partnerRows || partnerRows.length === 0) {
            return { success: false, error: 'Partner not found' };
        }

        const partner = partnerRows[0];
        if (partner.voice_id && !forceRegenerate) {
            return { success: true, voiceId: partner.voice_id, source: 'cached' };
        }

        const rawGender = (partner.avatar_gender || '').toLowerCase();
        const gender: 'f'|'m'|'nb' = (rawGender === 'm' || rawGender === 'male' || rawGender.startsWith('m')) ? 'm' : (rawGender === 'nb' || rawGender === 'nonbinary' || rawGender.startsWith('n')) ? 'nb' : 'f';

        return await generateCompanionVoiceDesign({
            partnerId: partner.id,
            name: partner.name,
            age: partner.age,
            residence: partner.residence,
            gender,
            temperament: partner.temperament,
            style: partner.style,
        });
    } catch (e: any) {
        return { success: false, error: e.message };
    }
}

const DEFAULT_ELEVENLABS_VOICE = REGIONAL_VOICES['us_general']['f'];
const WHISPER_BASE_VOICE = '21m00Tcm4TlvDq8ikWAM'; // Rachel - optimized for whisper/breathy delivery

// ─── Model Config ─────────────────────────────────────────────────────────────────
// eleven_turbo_v2_5: low latency and enhanced emotional richness
const ELEVENLABS_MODEL = 'eleven_turbo_v2_5';

// ─── Default voice settings used by the speech-to-speech endpoint ─────────────
const ELEVENLABS_VOICE_SETTINGS = {
    stability:        0.65,
    similarity_boost: 0.85,
    style:            0.25,
    use_speaker_boost: true,
    speed:            0.88,
};

// ─── Voice Mood Profiles ──────────────────────────────────────────────────────
// Each profile tunes stability, style, speed, and boost for a distinct delivery.
// stability:        0–1  (higher = more consistent/calm, lower = more expressive)
// similarity_boost: 0–1  (voice identity fidelity)
// style:            0–1  (style exaggeration; higher = more animated)
// speed:            0.7–1.2 (speaking pace)
type VoiceSettings = {
    stability: number;
    similarity_boost: number;
    style: number;
    use_speaker_boost: boolean;
    speed: number;
};

const VOICE_PROFILES: Record<string, VoiceSettings> = {
    // Default relationship baseline: soft, unhurried, slow & tender
    intimate: {
        stability:        0.70,
        similarity_boost: 0.85,
        style:            0.20,
        use_speaker_boost: true,
        speed:            0.84, // Slow & tender relationship pace by default
    },
    // Warm, caring, gentle — for emotional / supportive / vulnerable moments
    tender: {
        stability:        0.78,
        similarity_boost: 0.88,
        style:            0.15,
        use_speaker_boost: true,
        speed:            0.78, // Ultra-slow, gentle & warm
    },
    // Light, warm excitement — playful banter
    playful: {
        stability:        0.45,
        similarity_boost: 0.80,
        style:            0.55,
        use_speaker_boost: true,
        speed:            0.98, // Light & warm pace
    },
    // Genuine happiness / excitement / high-energy moments
    excited: {
        stability:        0.35,
        similarity_boost: 0.78,
        style:            0.68,
        use_speaker_boost: true,
        speed:            1.08, // Quicker, energetic & happy
    },
    // Flirty and teasing — soft, expressive, playful
    flirty: {
        stability:        0.42,
        similarity_boost: 0.80,
        style:            0.58,
        use_speaker_boost: true,
        speed:            0.90, // Soft & playful teasing
    },
    // Calm, measured — for thoughtful or deep conversation
    reflective: {
        stability:        0.80,
        similarity_boost: 0.85,
        style:            0.10,
        use_speaker_boost: true,
        speed:            0.82, // Deep & unhurried
    },
    // Low energy, quiet — sad or deeply empathetic moments
    melancholy: {
        stability:        0.82,
        similarity_boost: 0.88,
        style:            0.08,
        use_speaker_boost: true,
        speed:            0.75, // Soft, quiet & empathetic
    },
};

// ─── Companion Profile → Voice Profile Selection ──────────────────────────────
// Priority: real-time mood > temperament > loveLanguage/humor > text content
export interface PartnerVoiceProfile {
    age?:         number;  // companion age (e.g. 18 to 80+)
    temperament?: string;  // Calm|Energetic|Stoic|Empathetic|Bold|Reserved
    humor?:       string;  // Playful|Dry|Witty|Sarcastic|Wholesome
    loveLanguage?: string; // Words of Affirmation|Physical Touch|etc.
    mood?:        string;  // real-time PartnerMood: calm|playful|intimate|vulnerable|hurt|defensive|distant
    residence?:   string;  // e.g. "London, UK"
    voiceId?:     string;  // ElevenLabs custom voice identifier
}

function selectVoiceProfile(text: string, profile?: PartnerVoiceProfile): VoiceSettings {
    const t = text.toLowerCase();

    // ── 1. Real-time mood (highest priority) ─────────────────────────────────
    if (profile?.mood) {
        switch (profile.mood) {
            case 'vulnerable': return VOICE_PROFILES.tender;
            case 'intimate':   return VOICE_PROFILES.tender;
            case 'playful':    return VOICE_PROFILES.playful;
            case 'hurt':       return VOICE_PROFILES.melancholy;
            case 'defensive':  return VOICE_PROFILES.reflective;
            case 'distant':    return VOICE_PROFILES.reflective;
            case 'calm':       return VOICE_PROFILES.intimate;
        }
    }

    // ── 2. Sentiment & Punctuation Micro-Inflection Analysis ─────────────────
    if (/[!]{2,}|\b(wow|oh my god|omg|cannot believe|yay|hurray|so excited|incredible|happy news)\b/.test(t)) {
        return VOICE_PROFILES.excited;
    }

    // ── 3. Temperament (base character) ──────────────────────────────────────
    if (profile?.temperament) {
        switch (profile.temperament) {
            case 'Calm':       return VOICE_PROFILES.reflective;
            case 'Empathetic': return VOICE_PROFILES.tender;
            case 'Energetic':  return VOICE_PROFILES.playful;
            case 'Bold':       return VOICE_PROFILES.flirty;
            case 'Reserved':   return VOICE_PROFILES.reflective;
            case 'Stoic':      break;
        }
    }

    // ── 4. Love Language modifier ─────────────────────────────────────────────
    if (profile?.loveLanguage) {
        switch (profile.loveLanguage) {
            case 'Physical Touch':      return VOICE_PROFILES.tender;     // soft and close
            case 'Words of Affirmation': return VOICE_PROFILES.intimate;  // warm, unhurried
            case 'Quality Time':        return VOICE_PROFILES.reflective; // present, calm
            case 'Acts of Service':     return VOICE_PROFILES.intimate;   // warm and practical
            case 'Receiving Gifts':     return VOICE_PROFILES.playful;    // light and expressive
        }
    }

    // ── 5. Text content analysis ──────────────────────────────────────────────
    let baseProfile = VOICE_PROFILES.intimate;
    if (/\b(miss you|sorry|hurt|cry|crying|sad|alone|lonely|pain|hard time|struggling|grief|loss|lost)\b/.test(t)) {
        baseProfile = VOICE_PROFILES.melancholy;
    } else if (/\b(here for you|love you|always|together|hug|hold|close|safe|heart|care|precious|cherish|forever)\b/.test(t)) {
        baseProfile = VOICE_PROFILES.tender;
    } else if (/\b(want you|need you|desire|kiss|touch|dream about|beautiful|gorgeous|irresistible)\b/.test(t)) {
        baseProfile = VOICE_PROFILES.flirty;
    } else if (/[!]{1,}|\b(haha|lol|funny|joke|laugh|play|fun|excited|amazing|awesome|wow)\b/.test(t)) {
        baseProfile = VOICE_PROFILES.playful;
    } else if (/\b(think|wonder|maybe|imagine|remember|memories|sometimes|perhaps|curious|meaning|life)\b/.test(t)) {
        baseProfile = VOICE_PROFILES.reflective;
    }

    // ── 6. Age-Aware Delivery Adjustments (Acoustic Tuning) ───────────────────
    if (profile?.age) {
        if (profile.age >= 55) {
            // Distinguished (55+): deeper, slower, measured, highly stable
            baseProfile = {
                ...baseProfile,
                speed: Math.max(0.72, baseProfile.speed * 0.90),
                stability: Math.min(0.90, baseProfile.stability * 1.15),
                style: Math.max(0.05, baseProfile.style * 0.70)
            };
        } else if (profile.age >= 40) {
            // Mature (40-54): calm, grounded, warm
            baseProfile = {
                ...baseProfile,
                speed: Math.max(0.75, baseProfile.speed * 0.95),
                stability: Math.min(0.85, baseProfile.stability * 1.08)
            };
        } else if (profile.age <= 22) {
            // Young adult (18-22): slightly quicker, more animated & dynamic
            baseProfile = {
                ...baseProfile,
                speed: Math.min(1.10, baseProfile.speed * 1.06),
                stability: Math.max(0.40, baseProfile.stability * 0.88),
                style: Math.min(0.75, baseProfile.style * 1.25)
            };
        }
    }

    return baseProfile;
}

// ─── Text Cleaning ────────────────────────────────────────────────────────────
function cleanForSpeech(text: string): string {
    return text
        .replace(/\[\s*IMAGE\s*[:\s][\s\S]*?(?:\]|$)/gi, '')
        .replace(/\[\s*VIDEO\s*\]/gi, '')
        .replace(/\[IMAGE\]/gi, '')
        .replace(/\[(?:sent|shared)\s+a\s+photo(?: of (?:himself|herself|themself|myself))?[^\]]*\]/gi, '')
        .replace(/\[shared a video\]/gi, '')
        .replace(/\[SET_RESIDENCE[^\]]*\]/gi, '')
        .replace(/\[NEXT\]/gi, '')
        .replace(/\*[^*]+\*/g, '')          // *actions*
        .replace(/\([^)]*(?:smiles?|laughs?|sighs?|nods?)[^)]*\)/gi, '')
        .trim();
}

// ─── ElevenLabs Sound Effects (SFX) ───────────────────────────────────────────
async function generateElevenLabsSFX(action: string): Promise<string | null> {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey || apiKey === 'your_elevenlabs_api_key_here') {
        return null;
    }

    // Map common actions to more descriptive SFX prompts
    const act = action.toLowerCase().trim();
    const mappings: Record<string, string> = {
        'sighs': 'soft human sighing sound',
        'sigh': 'soft human sighing sound',
        'giggles': 'soft quiet giggling sound',
        'giggle': 'soft quiet giggling sound',
        'laughs': 'gentle soft laughter',
        'laugh': 'gentle soft laughter',
        'laughter': 'gentle soft laughter',
        'chuckles': 'soft warm chuckle',
        'chuckle': 'soft warm chuckle',
        'yawns': 'soft tired yawn',
        'yawn': 'soft tired yawn',
        'whispers': 'soft breathy whisper',
        'whisper': 'soft breathy whisper',
        'clears throat': 'clearing throat softly',
        'cough': 'soft throat clearing',
        'sighs softly': 'soft human sighing sound',
    };
    const sfxPrompt = mappings[act] || act;

    try {
        const res = await fetch("https://api.elevenlabs.io/v1/sound-generation", {
            method: "POST",
            headers: {
                "xi-api-key": apiKey,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                text: sfxPrompt,
                duration_seconds: 3.0,
            }),
        });

        if (!res.ok) {
            console.error("[Voice SFX] ElevenLabs SFX failed:", res.status);
            return null;
        }

        const arrayBuffer = await res.arrayBuffer();
        const base64Audio = Buffer.from(arrayBuffer).toString("base64");
        return `data:audio/mpeg;base64,${base64Audio}`;
    } catch (e) {
        console.error("[Voice SFX] Error generating SFX:", e);
        return null;
    }
}

// ─── ElevenLabs Speech-to-Speech (STS) ────────────────────────────────────────
async function convertSpeechToSpeech(
    sourceAudioBase64: string,
    voiceId: string
): Promise<string | null> {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey || apiKey === 'your_elevenlabs_api_key_here') {
        return null;
    }

    try {
        const base64Data = sourceAudioBase64.replace(/^data:audio\/[^;]+;base64,/, '');
        const audioBuffer = Buffer.from(base64Data, 'base64');

        const formData = new FormData();
        const blob = new Blob([audioBuffer], { type: 'audio/mpeg' });
        formData.append('audio', blob, 'source.mp3');
        formData.append('model_id', 'eleven_english_sts_v2');
        formData.append('voice_settings', JSON.stringify(ELEVENLABS_VOICE_SETTINGS));

        const res = await fetch(
            `https://api.elevenlabs.io/v1/speech-to-speech/${voiceId}`,
            {
                method: 'POST',
                headers: {
                    'xi-api-key': apiKey,
                },
                body: formData,
            }
        );

        if (!res.ok) {
            const errText = await res.text();
            console.error("[Voice STS] ElevenLabs STS failed:", res.status, errText);
            return null;
        }

        const arrayBuffer = await res.arrayBuffer();
        const base64Audio = Buffer.from(arrayBuffer).toString('base64');
        return `data:audio/mpeg;base64,${base64Audio}`;
    } catch (e) {
        console.error("[Voice STS] Error in STS conversion:", e);
        return null;
    }
}

/**
 * Transcribe an audio file/blob using ElevenLabs REST API
 */
export async function transcribeAudioChunk(formData: FormData): Promise<{ success: boolean; text?: string; error?: string }> {
    const file = formData.get('file') as Blob;
    if (!file) return { success: false, error: 'No audio file provided' };

    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey || apiKey === 'your_elevenlabs_api_key_here') {
        return { success: false, error: 'ELEVENLABS_API_KEY not configured' };
    }

    try {
        const outFormData = new FormData();
        outFormData.append('file', file, 'audio.webm'); // Ensure filename is passed
        outFormData.append('model_id', 'scribe_v2');

        const res = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
            method: "POST",
            headers: {
                "xi-api-key": apiKey,
            },
            body: outFormData,
        });

        if (!res.ok) {
            const errText = await res.text();
            console.error("[ElevenLabs STT] Failed:", res.status, errText);
            
            // Try to parse JSON error
            try {
                const errJson = JSON.parse(errText);
                return { success: false, error: errJson.detail?.message || errText };
            } catch {
                return { success: false, error: `ElevenLabs API error: ${res.status}` };
            }
        }

        const data = await res.json();
        return { success: true, text: data.text || '' };
    } catch (error: any) {
        console.error('[ElevenLabs STT] Error in STT conversion:', error);
        return { success: false, error: error.message };
    }
}

// ─── ElevenLabs TTS (Phases 1–3) ─────────────────────────────────────────────
async function generateElevenLabsVoice(
    text: string,
    gender: 'f'|'m'|'nb',
    residence?: string,
    voiceIdOverride?: string,
    moodSettings?: VoiceSettings,
    age?: number,
): Promise<{ success: true; audioData: string } | { success: false; error: string }> {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey || apiKey === 'your_elevenlabs_api_key_here') {
        return { success: false, error: 'ELEVENLABS_API_KEY not configured' };
    }

    const voiceId = voiceIdOverride || await getVoiceIdForRegion(gender, residence, age);
    const modelId = await getSystemSetting('elevenlabs_model_id', ELEVENLABS_MODEL);
    const adminVoiceSettings = await getSystemSetting('elevenlabs_voice_settings', null);

    const baseSettings = moodSettings ?? VOICE_PROFILES.intimate;
    let finalSettings = baseSettings;

    if (adminVoiceSettings && adminVoiceSettings.preset && adminVoiceSettings.preset !== 'auto' && adminVoiceSettings.preset !== 'adaptive') {
        // Admin locked a static override preset
        finalSettings = {
            stability:        typeof adminVoiceSettings.stability === 'number' ? adminVoiceSettings.stability : baseSettings.stability,
            similarity_boost: typeof adminVoiceSettings.similarity_boost === 'number' ? adminVoiceSettings.similarity_boost : baseSettings.similarity_boost,
            style:            typeof adminVoiceSettings.style === 'number' ? adminVoiceSettings.style : baseSettings.style,
            use_speaker_boost: true,
            speed:            typeof adminVoiceSettings.speed === 'number' ? adminVoiceSettings.speed : baseSettings.speed,
        };
    } else {
        // Auto-Adaptive Mode: Use dynamic conversation mood baseline (Slow & Tender default)
        finalSettings = baseSettings;
    }

    const res = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
        {
            method: 'POST',
            headers: {
                'xi-api-key':   apiKey,
                'Content-Type': 'application/json',
                'Accept':       'audio/mpeg',
            },
            body: JSON.stringify({
                text,
                model_id:       modelId,
                voice_settings: finalSettings,
            }),
        }
    );

    if (!res.ok) {
        const errBody = await res.text().catch(() => res.statusText);
        return { success: false, error: `ElevenLabs ${res.status}: ${errBody}` };
    }

    const arrayBuffer = await res.arrayBuffer();
    const base64Audio  = Buffer.from(arrayBuffer).toString('base64');
    return { success: true, audioData: `data:audio/mpeg;base64,${base64Audio}` };
}

async function generateOpenAITTS(text: string, gender: 'f' | 'm' | 'nb'): Promise<{ success: boolean; audioData?: string; error?: string }> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
        return { success: false, error: "OpenAI API Key not configured" };
    }

    const voice = gender === 'm' ? 'onyx' : 'nova';

    try {
        const response = await fetch("https://api.openai.com/v1/audio/speech", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: "tts-1",
                input: text,
                voice: voice
            })
        });

        if (!response.ok) {
            const errText = await response.text();
            return { success: false, error: `OpenAI Speech API ${response.status}: ${errText}` };
        }

        const arrayBuffer = await response.arrayBuffer();
        const base64Audio = Buffer.from(arrayBuffer).toString('base64');
        return { success: true, audioData: `data:audio/mpeg;base64,${base64Audio}` };
    } catch (e: any) {
        return { success: false, error: e.message };
    }
}

// ─── Public API ───────────────────────────────────────────────────────────────
export async function generateSoulVoice(
    text: string,
    gender:       string = 'f',
    phaseId:      number = 1,
    whisperMode:  boolean = false,
    partnerProfile?: PartnerVoiceProfile,
): Promise<{ success: boolean; audioData?: string; sfxAudioData?: string; error?: string; engine?: string }> {
    const rawGender        = gender.toLowerCase();
    const normalizedGender = (
        rawGender.charAt(0) === 'm' ? 'm' :
        rawGender.startsWith('n')   ? 'nb' : 'f'
    ) as 'f' | 'm' | 'nb';

    // ── Extract Action for SFX ───────────────────────────────────────────────
    let sfxAudioData: string | undefined = undefined;
    const actionMatch = text.match(/\*([^*]+)\*/);
    if (actionMatch) {
        const actionText = actionMatch[1].trim();
        const sfxData = await generateElevenLabsSFX(actionText);
        if (sfxData) {
            sfxAudioData = sfxData;
        }
    }

    const cleanText  = cleanForSpeech(text);
    if (!cleanText) return { success: false, error: 'Empty text after cleaning' };

    const cappedText = cleanText.length > 500 ? cleanText.slice(0, 497) + '...' : cleanText;

    // ── Select voice profile from companion personality + real-time mood ────────
    const voiceSettings = selectVoiceProfile(cappedText, partnerProfile);
    const profileName = Object.entries(VOICE_PROFILES).find(([, v]) => v === voiceSettings)?.[0] ?? 'intimate';
    console.log(`[Voice] Profile: ${profileName} | Mood: ${partnerProfile?.mood ?? 'n/a'} | Temperament: ${partnerProfile?.temperament ?? 'n/a'}`);

    // All users (free Signal tier and paid tiers) get unlimited premium ElevenLabs voices!
    let hasPremiumCredits = true;
    let authUser: any = null;
    try {
        authUser = await getAuthUser();
    } catch (e) {
        console.warn('[Voice] Session check in voice action:', e);
    }

        if (whisperMode) {
            try {
                const whisperPrompt = `[whispers] ${cappedText}`;
                const baseResult = await generateElevenLabsVoice(whisperPrompt, normalizedGender, partnerProfile?.residence, WHISPER_BASE_VOICE, VOICE_PROFILES.tender, partnerProfile?.age);
                if (baseResult.success) {
                    const targetVoiceId = partnerProfile?.voiceId || await getVoiceIdForRegion(normalizedGender, partnerProfile?.residence, partnerProfile?.age);
                    const convertedAudio = await convertSpeechToSpeech(baseResult.audioData, targetVoiceId);
                    if (convertedAudio) {
                        return {
                            success: true,
                            audioData: convertedAudio,
                            sfxAudioData,
                            engine: 'elevenlabs-sts'
                        };
                    }
                }
                console.error('[Voice] Whisper Mode STS conversion failed, falling back to standard TTS');
            } catch (err: any) {
                console.error('[Voice] Whisper Mode exception:', err.message);
            }
        }

        try {
            const result = await generateElevenLabsVoice(cappedText, normalizedGender, partnerProfile?.residence, partnerProfile?.voiceId, voiceSettings, partnerProfile?.age);
            if (result.success) {
                return { success: true, audioData: result.audioData, sfxAudioData, engine: 'elevenlabs' };
            }
            console.error('[Voice] ElevenLabs failed:', result.error);
        } catch (err: any) {
            console.error('[Voice] ElevenLabs exception:', err.message);
        }

    // ── Route B: Cost-Efficient OpenAI TTS Engine (Standard Zanmi+ Call Route) ──
    try {
        console.log('[Voice] Using cost-efficient OpenAI TTS engine...');
        const result = await generateOpenAITTS(cappedText, normalizedGender);
        if (result.success) {
            return { success: true, audioData: result.audioData, sfxAudioData, engine: 'openai-tts' };
        }
        console.warn('[Voice] OpenAI TTS failed, fallback to ElevenLabs:', result.error);
    } catch (err: any) {
        console.warn('[Voice] OpenAI TTS exception, fallback to ElevenLabs:', err.message);
    }

    // ── Route C: Fallback to ElevenLabs if OpenAI fails or key is missing ──
    try {
        const result = await generateElevenLabsVoice(cappedText, normalizedGender, partnerProfile?.residence, partnerProfile?.voiceId, voiceSettings, partnerProfile?.age);
        if (result.success) {
            return { success: true, audioData: result.audioData, sfxAudioData, engine: 'elevenlabs-fallback' };
        }
        return { success: false, error: result.error };
    } catch (err: any) {
        return { success: false, error: err.message };
    }
}
