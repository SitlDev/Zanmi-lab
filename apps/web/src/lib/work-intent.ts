/**
 * "Show me your work" / "can I see what you're working on?"
 *
 * Ari: the companion "is not able to show me the work that they're currently working on".
 * Asked to see their work, companions sent a selfie (a "normal lifestyle scene") or talked
 * about the piece instead of showing it. In context, "show me your work" means: share the
 * actual piece you're making (the drawing, the design, the page, the pottery), something
 * you're proud to show.
 *
 * This module:
 *  - detects that ask (isShowWorkAsk),
 *  - finds what the companion has already SAID it is working on, so the piece it shows
 *    matches its own words (extractStatedWork),
 *  - falls back to the companion's side project / creative pursuit when it has said nothing yet,
 *  - and returns an object-focus subject so the photo shows the work itself, not a person.
 *
 * Pure functions: no I/O, no model calls.
 */
import type { ObjectFocus } from './object-focus';

const SEE = String.raw`(?:show me|show us|lemme see|let me see|let me have a look at|can i see|could i see|may i see|can i have a look at|i want to see|i wanna see|i'?d love to see|i would love to see|wanna see|want to see|send me)`;

/** "your work", "your latest project", "what you made", "what you're working on / painting / writing". */
const WORK_OBJECT = String.raw`(?:(?:your|ur|the|some of your)\s+(?:(?:new|latest|recent|current|finished|last|other)\s+)?(?:work|project|projects|piece|pieces|creation|creations|art|artwork|portfolio|progress|handiwork|masterpiece|draft|drafts|wip)|what (?:you(?:'re| are|'ve been| have been)?|u(?:'re| are)?|ur)\s+(?:been\s+)?(?:working on|making|creating|building|designing|painting|drawing|sketching|writing|cooking|baking|crafting|shooting|editing|sewing|knitting|up to)|what you (?:made|created|built|designed|painted|drew|wrote|baked|cooked|shot|finished))`;

const SHOW_WORK_RE = new RegExp(String.raw`\b(?:${SEE}|can you show me|could you show me|will you show me|would you show me|show)\s+(?:me\s+)?${WORK_OBJECT}\b`, 'i');

/** "how's the project coming? show me" / "let me see it" right after "how's your work going" — a pronoun ask about work. */
const WORK_PRONOUN_RE = new RegExp(String.raw`\b(?:project|piece|work|design|painting|drawing|sketch|zine|draft)\b[^.!]{0,60}\b(?:show me|let me see|can i see|send (?:me )?(?:a )?(?:pic|photo|picture))\b`, 'i');

/** Not a show ask: "show me what you're up to tonight" is fine as a work/activity ask, but these are about the user. */
const NOT_WORK_RE = /\b(?:show me (?:yourself|you)|what you look like|what you'?re wearing)\b/i;

export function isShowWorkAsk(text: string | null | undefined): boolean {
    const t = (text || '').trim();
    if (!t || NOT_WORK_RE.test(t)) return false;
    return SHOW_WORK_RE.test(t) || WORK_PRONOUN_RE.test(t);
}

/** Strips [IMAGE: ...] style tags so only what the companion said is read. */
function stripTags(text: string): string {
    return (text || '').replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
}

const STATED_WORK_RE = new RegExp(
    String.raw`\b(?:i'?m|i am|i was|i've been|i have been|been|just|currently|still)\s+(?:\w+\s+)?(?:working on|finishing(?: up)?|designing|painting|drawing|sketching|writing|building|making|creating|crafting|editing|shooting|sewing|knitting|baking|developing|putting together|curating|throwing)\s+((?:(?:a|an|the|my|this|that|some|our)\s+)?[^.!?\n]{3,90})`,
    'gi',
);
const FINISHED_RE = new RegExp(
    String.raw`\b(?:i|i've|i have|i just)\s+(?:just\s+)?(?:finished|completed|wrapped up|made|designed|painted|drew|wrote|built|sketched)\s+((?:a|an|the|my|this|that|some)\s+[^.!?\n]{3,90})`,
    'gi',
);

/** Words that mean the "work" is the companion's job/day rather than a thing it can show. */
const NOT_A_PIECE = /^(?:(?:a|an|the|my|some)\s+)?(?:stuff|things|it|that|this|something|work|my job|a lot|out|on myself|late|today|tonight|hard|dinner plans?|plans?)\b/i;

function cleanStated(raw: string): string {
    return raw
        .replace(/\b(?:for (?:you|u|us)|right now|rn|today|tonight|lately|at the moment|again|haha|lol)\b.*$/i, '')
        .replace(/\s+(?:and|but|so|because|while|which|that i|it'?s|i'?m)\s.*$/i, '')
        .replace(/[,;:]+$/, '')
        .trim()
        .slice(0, 90);
}

/**
 * What the companion has already said it is working on, newest first.
 * "I just finished a design project for a new eco-friendly community center" -> "a design project for a new eco-friendly community center".
 * @param recentAssistantTexts companion messages, NEWEST FIRST.
 */
export function extractStatedWork(recentAssistantTexts: string[]): string | null {
    for (const raw of recentAssistantTexts.filter(Boolean).slice(0, 8)) {
        const text = stripTags(raw);
        let last: string | null = null;
        for (const re of [STATED_WORK_RE, FINISHED_RE]) {
            re.lastIndex = 0;
            let m: RegExpExecArray | null;
            while ((m = re.exec(text)) !== null) {
                const phrase = cleanStated(m[1]);
                if (phrase.split(/\s+/).length >= 2 && !NOT_A_PIECE.test(phrase)) last = phrase;
            }
        }
        if (last) return last;
    }
    return null;
}

/** Head noun for the negative prompt / logging: last content word of the phrase before "for/of/with". */
function headOf(phrase: string): string {
    const core = phrase.split(/\s+(?:for|of|with|about|in|on|at|combining|featuring|using)\s+/i)[0];
    const words = core.replace(/^(?:a|an|the|my|this|that|some|our)\s+/i, '').split(/\s+/).filter(Boolean);
    return (words[words.length - 1] || 'piece').toLowerCase();
}

/**
 * The thing to show for a "show me your work" ask.
 * Prefers the companion's own words; falls back to its side project / creative pursuit.
 */
export function resolveWorkFocus(
    recentAssistantTexts: string[],
    fallback?: { sideProject?: string | null; creativePursuit?: string | null },
): ObjectFocus | null {
    const stated = extractStatedWork(recentAssistantTexts);
    if (stated) return { phrase: stated, head: headOf(stated), mode: 'object', source: 'history' };
    const fb = (fallback?.sideProject || fallback?.creativePursuit || '')
        .split(/\s+[—-]\s+/)[0]
        .replace(/^(?:curating|designing|building|planning|developing|making|creating|writing|crafting)\s+/i, '')
        .trim();
    if (fb) return { phrase: fb.slice(0, 90), head: headOf(fb), mode: 'object', source: 'user' };
    return null;
}

/**
 * Prompt for a work shot: the piece itself, as the companion would photograph it to show it off.
 * The companion's hands may be in frame; no face, no selfie.
 */
export function buildWorkFocusPrompt(focus: ObjectFocus): string {
    return `OBJECT: (${focus.phrase}:1.4), the finished or in-progress piece itself shown as the main subject, as photographed by its maker to show it off, on their desk or workspace with tools nearby, sharp focus on the work, natural light, photorealistic`;
}

/** One-turn directive for the chat model when the user asks to see the companion's work. */
export function showWorkDirective(focus: ObjectFocus | null): string {
    const what = focus ? `"${focus.phrase}"` : 'the piece you have been working on';
    return `\n\n[SYSTEM DIRECTIVE FOR THIS TURN: They are asking to SEE your actual work, the thing itself (${what}), not a photo of you and not a description. Be proud of it: one or two short lines about what they're looking at or what you're happiest with, then append [IMAGE: OBJECT: ${focus ? focus.phrase : 'your piece'}, shown as the main subject on your workspace]. Keep it consistent with what you already told them about it. Do not change the subject, do not send a selfie, do not ask them for a photo instead.]`;
}
