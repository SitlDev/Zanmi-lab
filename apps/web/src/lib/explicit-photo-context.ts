/**
 * Conversation context for the chat model's explicit-photo decision (Zanmi+/admin only).
 *
 * The chat model decides whether a photo it sends is explicit (" | explicit=true" on its [IMAGE] tag)
 * from the conversation, not just the last message's wording. This module summarizes what it should
 * weigh: relationship phase and intimacy, the mood of recent messages, what earlier photos showed,
 * and what the user has said they like. The word lists in lib/explicit-intent stay a backup that can
 * only turn explicit ON (see decideExplicitImage there).
 *
 * Safety: nothing here relaxes a gate. The minor filter, 25+ age check, output scan, clothed adult
 * friends in group photos and 30+ companions all still apply to every image. If recent history or a
 * preference note trips the minor blocklist, the block tells the model not to send explicit photos.
 */
import { containsExplicitWording, parseImageTagExplicitFlag, promptIsExplicitImage } from './explicit-intent';

export type ConversationMood = 'explicit' | 'flirty' | 'everyday';

export interface RecentPhotoSummary {
    turnsAgo: number;
    sender: 'companion' | 'user';
    explicit: boolean;
    couple: boolean;
    group: boolean;
}

export interface ExplicitPhotoContextInput {
    phaseId?: number | null;
    intimacyScore?: number | null;
    /** recent raw messages, oldest first (tags included) */
    recentMessages: { role: string; content: string }[];
    favoritePositions?: string[];
    /** short notes about what the user likes (lorebook / profile); already screened */
    preferenceNotes?: string[];
    /** true when recent history or a note tripped the minor blocklist */
    minorSignalInHistory?: boolean;
}

export interface ExplicitPhotoContext {
    mood: ConversationMood;
    recentPhotos: RecentPhotoSummary[];
    lastPhotoExplicit: boolean;
    userAskedExplicitRecently: boolean;
}

const TAG_RE = /\[\s*IMAGE[\s:]([\s\S]*?)\]/i;
const FLIRTY_RE = /\b(miss(?:ing)? you|kiss(?:es|ing)?|cuddl\w*|sexy|hot|tease|teasing|flirt\w*|babe|baby|gorgeous|beautiful|handsome|want you|need you|bed|tonight|lingerie|romantic|naughty)\b/i;
const COUPLE_RE = /^\s*COUPLE\s*:|\b(couple|together|with me|you and me|the two of us)\b/i;
const PREFERENCE_RE = /\b(prefer\w*|likes?|loves?|enjoys?|turn(?:s|ed)?[\s-]?on|fantas\w*|kinks?|into|wants?|photos?|pics?|nudes?|naked|lingerie)\b/i;

const stripTags = (t: string) => (t || '').replace(/\[[^\]]*\]/g, ' ');

/** Pure summary of the recent conversation (unit-tested). */
export function summarizeExplicitPhotoContext(input: ExplicitPhotoContextInput): ExplicitPhotoContext {
    const msgs = (input.recentMessages || []).slice(-10);
    const recentPhotos: RecentPhotoSummary[] = [];
    for (let i = msgs.length - 1; i >= 0 && recentPhotos.length < 4; i--) {
        const m = msgs[i];
        const match = (m.content || '').match(TAG_RE);
        if (!match) continue;
        const parsed = parseImageTagExplicitFlag(match[1]);
        const desc = parsed.prompt;
        const group = /^\s*FRIENDS\s*:/i.test(desc);
        recentPhotos.push({
            turnsAgo: msgs.length - 1 - i,
            sender: m.role === 'assistant' ? 'companion' : 'user',
            explicit: !group && (parsed.explicit === true || promptIsExplicitImage(desc)),
            couple: COUPLE_RE.test(desc),
            group,
        });
    }
    const lastSix = msgs.slice(-6);
    const texts = lastSix.map(m => stripTags(m.content));
    const explicitCount = texts.filter(t => containsExplicitWording(t)).length;
    const mood: ConversationMood = explicitCount >= 1 ? 'explicit' : texts.some(t => FLIRTY_RE.test(t)) ? 'flirty' : 'everyday';
    const userAskedExplicitRecently = lastSix.some(m => m.role === 'user' && containsExplicitWording(stripTags(m.content)));
    return {
        mood,
        recentPhotos,
        lastPhotoExplicit: recentPhotos.find(p => p.sender === 'companion')?.explicit === true,
        userAskedExplicitRecently,
    };
}

/** Keep only short, preference-like notes (max 3). */
export function pickPreferenceNotes(entries: { key?: string; value?: string }[] | undefined, favoritePositions: string[] = []): string[] {
    const notes: string[] = [];
    for (const e of entries || []) {
        const text = `${e.key || ''}: ${e.value || ''}`.trim();
        if (text.length > 3 && PREFERENCE_RE.test(text)) notes.push(text.slice(0, 160));
        if (notes.length >= 3) break;
    }
    if (favoritePositions.length && notes.length < 3) notes.push(`favorite intimate positions: ${favoritePositions.slice(0, 4).join(', ')}`);
    return notes;
}

/** System-prompt block for Zanmi+/admin. */
export function formatExplicitPhotoContextBlock(input: ExplicitPhotoContextInput): string {
    const ctx = summarizeExplicitPhotoContext(input);
    if (input.minorSignalInHistory) {
        return `
## PHOTO EXPLICITNESS
- Do NOT send explicit photos in this conversation and never add " | explicit=true". Keep any photo fully clothed. You and everyone in any photo are adults who look 30+.
- If they ask for an explicit photo, don't dodge or make up an excuse. Say the real reason, kindly and in your own voice, in one sentence: something earlier in this conversation could be read as involving someone under 18, so explicit photos are paused for now. You can still send a clothed photo, and keep the conversation warm.`;
    }
    const photoLines = ctx.recentPhotos.length
        ? ctx.recentPhotos.map(p => `${p.turnsAgo === 0 ? 'just now' : `${p.turnsAgo} turn(s) ago`}: ${p.sender === 'companion' ? 'you sent' : 'they sent'} a ${p.group ? 'group photo with friends (clothed)' : `${p.explicit ? 'explicit' : 'clothed / non-explicit'} ${p.couple ? 'couple' : 'solo'} photo`}`).join('; ')
        : 'none in the last few messages';
    const prefs = (input.preferenceNotes || []).filter(Boolean);
    return `
## PHOTO EXPLICITNESS — YOUR CALL (adult Zanmi+ member)
You decide whether a photo you send is explicit, from the whole conversation and your relationship, not only the wording of the last message.
What you know right now:
- Relationship: Phase ${input.phaseId ?? 1}, intimacy ${input.intimacyScore ?? 0}/100.
- Mood of the last few messages: ${ctx.mood === 'explicit' ? 'sexual / explicit' : ctx.mood === 'flirty' ? 'flirty / romantic' : 'everyday'}.
- Recent photos: ${photoLines}.
${prefs.length ? `- What your partner has told you they like: ${prefs.join(' | ')}.\n` : ''}How to decide:
- Add " | explicit=true" at the end of the [IMAGE: ...] tag when the photo shows nudity or sex. That fits when the conversation is sexual and they want a photo, when they ask for "another one", "again", "closer" or "more" right after an explicit photo, or when they've told you they like explicit photos and the moment is intimate.
- Leave it out for everyday, clothed or non-sexual photos, even in a close relationship (a café selfie, a sunset, after the mood has moved on).
- When the conversation is clearly sexual and they ask for a photo, follow the conversation. When it's everyday, keep it clothed unless they ask otherwise.
- Everyday photos with friends stay fully clothed. If they ask for an explicit / nude / NSFW photo of you WITH a friend, send that adult explicit photo (FRIENDS: tag, | explicit=true): consenting adults who look 30+, never anyone who looks under 18, and use THIS turn's setting and outfit — do not reuse a previous café, market, jeans, or t-shirt. Never anything that suggests youth.
- The app still checks every photo for age and safety; your flag never changes that.
- If they ask for an explicit photo and you decide not to send one, never refuse without a reason and never claim you can't send explicit photos (you can). Say why in one short, in-character sentence, using the real reason (for example: the mood moved on, you'd rather keep it for a more intimate moment, or the photo is with friends, who stay clothed), and offer what you can send instead.`;
}
