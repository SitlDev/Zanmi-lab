/**
 * Cleans the chat history sent to the companion model so a run of stock replies
 * ("[happy] Here you go, my love") can't keep re-teaching itself.
 */

type Msg = { role: 'user' | 'assistant' | 'system'; content: string };

/** Lowercase bracketed mood cues the model invents ("[happy]", "[soft smile]"). System tags are uppercase and untouched. */
const MOOD_TAG = /\[[a-z][a-z ,'-]{1,24}\](?!\()\s*/g;

export function stripMoodTags(text: string): string {
    return (text || '').replace(MOOD_TAG, '').replace(/[ \t]{2,}/g, ' ').trim();
}

/** Replace media tags in past companion turns with a short marker; per-turn directives teach the tag format. */
export function collapseMediaTags(text: string): string {
    return (text || '')
        .replace(/\[\s*IMAGE[\s:][\s\S]*?(?:\]|$)/gi, '(sent a photo)')
        .replace(/\[\s*VIDEO[^\]]*\]/gi, '(sent a video)')
        .replace(/\s{2,}/g, ' ')
        .trim();
}

function normalize(text: string): string {
    return text.toLowerCase().replace(/\(sent a (?:photo|video)\)/g, '').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function opening(text: string, words = 4): string {
    return normalize(text).split(' ').slice(0, words).join(' ');
}

/**
 * - strips mood tags and collapses media tags in companion turns
 * - drops exact-duplicate companion replies (keeps the most recent one)
 * - merges consecutive same-role turns so roles still alternate
 */
export function deloopHistory(history: Msg[]): Msg[] {
    const cleaned = history.map(m =>
        m.role === 'assistant' ? { ...m, content: collapseMediaTags(stripMoodTags(m.content)) } : m
    );

    const lastIndexOf = new Map<string, number>();
    cleaned.forEach((m, i) => {
        if (m.role === 'assistant') lastIndexOf.set(normalize(m.content), i);
    });

    const kept = cleaned.filter((m, i) => {
        if (m.role !== 'assistant') return true;
        const key = normalize(m.content);
        if (!m.content.trim()) return false;
        return lastIndexOf.get(key) === i;
    });

    const merged: Msg[] = [];
    for (const m of kept) {
        const prev = merged[merged.length - 1];
        if (prev && prev.role === m.role && m.role !== 'system') {
            prev.content = `${prev.content}\n${m.content}`;
        } else {
            merged.push({ ...m });
        }
    }
    return merged;
}

/**
 * When recent companion replies keep starting the same way, returns a short
 * directive naming the stuck phrase; otherwise an empty string.
 */
export function loopBreakerDirective(history: Msg[]): string {
    const recent = history
        .filter(m => m.role === 'assistant')
        .slice(-4)
        .map(m => opening(collapseMediaTags(stripMoodTags(m.content))))
        .filter(Boolean);
    const counts = new Map<string, number>();
    for (const o of recent) counts.set(o, (counts.get(o) || 0) + 1);
    const stuck = [...counts.entries()].find(([, c]) => c >= 2)?.[0];
    if (!stuck) return '';
    return `\n\n## YOU ARE REPEATING YOURSELF (FIX THIS TURN):\n- Your recent replies kept starting with "${stuck}". Do not use that phrase or anything like it.\n- Answer what your partner just said, directly and in your own words (2–4 sentences).\n- Only add an [IMAGE: ...] tag if they asked for a photo in their latest message.\n- Never start with a bracketed mood like [happy].`;
}

/**
 * Plain-language memory of a photo for the chat model, from the stored [IMAGE: ...] prompt.
 * Stored prompts are image-model language ("candid group photo of 2 consenting adults,
 * (friend 1: adult woman ...:1.15), photorealistic"); shown to the chat model as-is, it
 * started replying with that text instead of sending a photo.
 */
export function plainPhotoMemory(desc: string): string {
    let d = (desc || '')
        .replace(/\|\s*explicit=\w+/gi, '')
        .replace(/^\s*[A-Z_]{2,15}:\s*/, '')
        .replace(/\(([^()]*?):\s*\d(?:\.\d+)?\)/g, '$1');
    const group = d.match(/group photo of (\d) consenting adults/i);
    if (group) {
        const n = Number(group[1]) - 1;
        const scene = d.split(',').map(s => s.trim()).filter(s => s && !/consenting|friend \d|companion|sharp focus|fully clothed|outfits?|face|adults?|photorealistic|8k|uhd|poses?/i.test(s)).slice(0, 2).join(', ');
        return `a photo of you with ${n === 1 ? 'a friend' : `${n} friends`}${scene ? `, ${scene}` : ''}`;
    }
    d = d.split(',').map(s => s.trim())
        .filter(s => s && !/\b(?:\d+ year old|photorealistic|8k|uhd|solo|1person|same character|identity|sharp focus|looking at camera|cinematic|lighting|skin|eyes|face|hair|build|earrings)\b/i.test(s))
        .slice(0, 4).join(', ');
    return d.slice(0, 160) || 'a photo of you';
}

/** Image-model wording in a chat reply: the model wrote the prompt as dialogue instead of a tag. */
const PROMPT_SPEAK = [
    /consenting adults?/i, /\bcandid (?:group )?photo of\b/i, /\(?friend \d\s*[:,]/i, /\(\s*[^()]{3,}:\s*1\.\d\)/,
    /\bphotorealistic\b/i, /\bsolo 1person\b/i, /\b8k uhd\b/i, /\bin sharp focus\b/i, /\bmain subject\b/i,
    /\badult (?:woman|man) in (?:her|his) (?:early |mid |late )?\d0s\b/i,
];
export function looksLikeLeakedImagePrompt(text: string): boolean {
    const t = (text || '').replace(/\[[^\]]*\]/g, ' ');
    let hits = 0;
    for (const re of PROMPT_SPEAK) if (re.test(t)) hits++;
    return hits >= 2;
}
