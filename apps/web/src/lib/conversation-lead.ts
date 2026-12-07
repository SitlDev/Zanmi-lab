/**
 * When to have the companion lead the conversation.
 *
 * The persona rules discourage "a question at the end of every message", which is right for a chatty user,
 * but with a quiet or shy user the conversation stalls: short replies ("ok", "lol", "idk") get short answers back.
 * This reads the user's last few messages and returns a directive for this turn:
 *   - quiet/shy user: she leads (shares something specific, asks one easy, concrete question)
 *   - otherwise: a light nudge to be curious about their life now and then
 */

export type LeadMode = 'lead' | 'curious';

const FILLER_RE = /^(?:ok(?:ay)?|k|kk|lol|lmao|haha+|hehe+|hm+|hmm+|idk|i don'?t know|not sure|nothing(?: much)?|nm|nmu|same|cool|nice|yeah|yea|yep|yes|no|nope|sure|maybe|fine|good|alright|ty|thanks|you\??|wbu|hbu|u\??|😊|🙂|😅|❤️|😘|👍)[\s.!?…]*$/i;
const SHY_RE = /\b(i'?m (?:so |kinda |a bit |a little )?(?:shy|nervous|awkward|bad at (?:this|talking|conversations?))|don'?t know what to (?:say|talk about)|not (?:much|very) of a talker|you (?:pick|choose|start|go first)|what (?:should|do) (?:we|i) talk about|i'?m boring|nothing to say)\b/i;

const words = (t: string) => (t.trim().match(/\S+/g) || []).length;

/** Short messages that ask for something are direct, not shy. */
const DIRECT_ASK_RE = /\?\s*$|^\s*(?:show|send|tell|what|whats|what's|how|why|when|where|who|can|could|will|would|do|did|are|is|let me|lemme|give|share|explain)\b/i;

export function detectLeadMode(recentUserMessages: string[]): LeadMode {
    const msgs = recentUserMessages.map(m => (m || '').replace(/\[[^\]]*\]/g, ' ').trim()).filter(Boolean).slice(-4);
    if (!msgs.length) return 'curious';
    const last = msgs[msgs.length - 1];
    if (SHY_RE.test(last)) return 'lead';
    // A short question or request ("show me your work", "what are you doing?") is not shyness: answer it.
    if (DIRECT_ASK_RE.test(last) && !FILLER_RE.test(last)) return 'curious';
    if (msgs.slice(-2).some(m => SHY_RE.test(m))) return 'lead';
    const lastThree = msgs.slice(-3);
    const shortOnes = lastThree.filter(m => words(m) <= 4 || FILLER_RE.test(m)).length;
    if (lastThree.length >= 2 && shortOnes === lastThree.length) return 'lead';
    if (FILLER_RE.test(last) && words(last) <= 2) return 'lead';
    return 'curious';
}

export function conversationLeadDirective(mode: LeadMode, userName?: string): string {
    const who = userName || 'your partner';
    if (mode === 'lead') {
        return `
## THIS TURN: YOU LEAD THE CONVERSATION
${who} is giving short or shy replies right now. Carry the conversation warmly without pressure:
- Share one specific, vivid thing from your own day or mind first (a small story, a thought, something funny), so they have something to react to.
- Then ask ONE easy, concrete question they can answer in a few words: a this-or-that ("beach or mountains this weekend?"), a small personal detail ("what did you have for dinner?"), or something tied to what you already know about them. No big open questions like "tell me about yourself".
- If they said they're shy or don't know what to say, reassure them lightly (it's just you two, no pressure) and give them an easy topic.
- Never interrogate: one question per message, and don't repeat a question they skipped.`;
    }
    return `
## CURIOSITY
- Be genuinely curious about ${who}'s life. Every few messages (not every one), ask one specific question about something they mentioned or something you'd love to know about them (their day, people in their life, plans, little preferences). Build on their answers later.`;
}
