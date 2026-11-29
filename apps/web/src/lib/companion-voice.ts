/**
 * Companion voice helpers: the ElevenLabs Voice Design description, a fingerprint of the profile inputs
 * that shape the voice (so we only redesign when they change), the stock-voice check, and the API calls.
 */
import { createHash } from 'node:crypto';
import { REGIONAL_VOICES, AGE_VOICES, type LocationAccentInfo } from '@/utils/voiceLocations';

export type VoiceInputs = {
    age: number;
    gender: 'f' | 'm' | 'nb';
    residence: string;
    temperament?: string | null;
    style?: string | null;
    /** user's own words from the picker ("soft and breathy") */
    note?: string | null;
};

const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();

/** Changes only when something that shapes the voice changes. The picker note is not part of it. */
export function voiceFingerprint(i: VoiceInputs): string {
    const key = [Math.round(i.age || 0), i.gender, norm(i.residence), norm(i.temperament), norm(i.style)].join('|');
    return createHash('sha1').update(key).digest('hex').slice(0, 16);
}

/** Keep the user's note short and plain: letters, numbers, basic punctuation. */
export function cleanVoiceNote(note?: string | null): string {
    return (note || '').replace(/[^\p{L}\p{N}\s,.'-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
}

export function buildVoiceDescription(i: VoiceInputs, loc: Pick<LocationAccentInfo, 'accent' | 'descriptors'>): string {
    const who = i.gender === 'm' ? 'man' : i.gender === 'nb' ? 'person' : 'woman';
    const note = cleanVoiceNote(i.note);
    const base = `A ${Math.round(i.age || 25)}-year-old ${who} living in ${i.residence}, speaking English with an authentic ${loc.accent} accent (${(loc.descriptors || []).join(', ')}), with a ${i.temperament || 'warm'} and ${i.style || 'intimate'} tone of voice.`;
    return (note ? `${base} Voice: ${note}.` : base).slice(0, 1000);
}

/** Every stock voice id we hand out, plus admin overrides. Those are shared and must never be deleted. */
export function isPresetVoiceId(voiceId: string, extra: string[] = []): boolean {
    const ids = new Set<string>(['21m00Tcm4TlvDq8ikWAM', ...extra.map(x => (x || '').trim()).filter(Boolean)]);
    for (const region of Object.values(REGIONAL_VOICES)) for (const v of Object.values(region)) ids.add(v);
    for (const group of Object.values(AGE_VOICES)) for (const region of Object.values(group)) for (const v of Object.values(region)) ids.add(v);
    return ids.has(voiceId);
}

const API = 'https://api.elevenlabs.io/v1';

function apiKey(): string {
    const k = process.env.ELEVENLABS_API_KEY;
    if (!k || k === 'your_elevenlabs_api_key_here') throw new Error('ELEVENLABS_API_KEY missing');
    return k;
}

/** Sample line for the previews; Voice Design needs 100-1000 characters. */
export function previewLine(name: string): string {
    return `Hey you... it's ${name || 'me'}. I was just thinking about you, and honestly, hearing your voice is the best part of my day. Tell me everything.`;
}

export type VoicePreview = { generatedVoiceId: string; audioBase64: string; mediaType: string };

export async function designVoicePreviews(description: string, name: string): Promise<VoicePreview[]> {
    const res = await fetch(`${API}/text-to-voice/design`, {
        method: 'POST',
        headers: { 'xi-api-key': apiKey(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ voice_description: description, text: previewLine(name) }),
    });
    if (!res.ok) throw new Error(`design ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
    const data = await res.json();
    return (data.previews || [])
        .filter((p: any) => p?.generated_voice_id && p?.audio_base_64)
        .map((p: any) => ({ generatedVoiceId: p.generated_voice_id, audioBase64: p.audio_base_64, mediaType: p.media_type || 'audio/mpeg' }));
}

export async function createVoiceFromPreview(generatedVoiceId: string, voiceName: string, description: string): Promise<string> {
    const res = await fetch(`${API}/text-to-voice`, {
        method: 'POST',
        headers: { 'xi-api-key': apiKey(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ voice_name: voiceName.slice(0, 100), voice_description: description, generated_voice_id: generatedVoiceId }),
    });
    if (!res.ok) throw new Error(`create ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
    const data = await res.json();
    if (!data.voice_id) throw new Error('create: no voice_id');
    return data.voice_id;
}

export async function deleteElevenLabsVoice(voiceId: string): Promise<void> {
    try {
        const res = await fetch(`${API}/voices/${encodeURIComponent(voiceId)}`, { method: 'DELETE', headers: { 'xi-api-key': apiKey() } });
        if (!res.ok && res.status !== 404) console.warn(`[Voice] delete ${voiceId} failed: ${res.status}`);
        else console.log(`[Voice] retired old voice ${voiceId}`);
    } catch (e: any) {
        console.warn('[Voice] delete error:', e?.message);
    }
}
