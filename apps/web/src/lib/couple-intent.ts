import { userAsksForFriendPhoto } from './group-photo';

/**
 * Couple vs solo decision for companion photos.
 *
 * Rule: when the user's latest message is known, the shot is SOLO unless that message itself asks for
 * both of them. Words in the generated image description / companion reply never turn couple mode on.
 * "again / another / fix ..." carries couple mode forward only when the previous delivered image was a
 * couple shot the user explicitly asked for.
 *
 * "you and a female friend together" is a friend photo, not a couple shot with the user.
 */

/** The user explicitly asks for both of them in the picture. */
export const USER_EXPLICIT_COUPLE_RE = new RegExp(
    '\\b(' + [
        // "us / we / together"
        'us', 'we', "we're", 'our', 'ourselves', 'together', 'both of us', 'the two of us', 'the 2 of us', 'two of us',
        'you and me', 'me and you', 'you and i', 'me n you', 'you n me', 'u and me', 'me and u',
        'couple', 'couples', 'with me', 'with you and me', 'of me and you', 'of you and me', 'of me with you', 'of you with me',
        // the user is in the picture with the companion
        'holding me', 'hugging me', 'kissing me', 'cuddling me', 'cuddling with me', 'touching me', 'next to me', 'beside me',
        'in my arms', 'in my lap', 'on my lap', 'on me', 'on top of me', 'under me', 'beneath me', 'behind me', 'against me',
        'riding me', 'sucking me', 'blowing me', 'inside me', 'in me', 'fuck me', 'fucking me',
        'my cock', 'my dick', 'my penis',
        // partnered acts
        'sex with', 'having sex', 'making love', 'make love', 'intercourse', 'penetrat\\w*', 'blowjob', 'blow job', 'handjob',
        'missionary', 'doggy', 'doggystyle', 'doggy style', 'cowgirl', 'reverse cowgirl', 'spooning', 'sixty nine', '69',
    ].map(s => s.replace(/ /g, '\\s+')).join('|') + ')\\b',
    'i'
);

/** Short follow-ups that continue the previous photo ("another", "again", "fix it"). */
export const CONTINUATION_RE = /\b(again|another|another one|one more|more|resend|redo|retry|try again|fix|fix it|same|closer|different angle|different position|continue|do it again|give me another)\b/i;

export function userAsksForCouple(userMessage: string | null | undefined): boolean {
    const msg = (userMessage || '').trim();
    if (!msg) return false;
    if (userAsksForFriendPhoto(msg)) return false;
    return USER_EXPLICIT_COUPLE_RE.test(msg);
}

export type CoupleDecisionInput = {
    /** The user's latest message, if known (empty/undefined = unknown). */
    userMessage?: string | null;
    /** The previous delivered image was a couple shot AND the user explicitly asked for it. */
    previousWasRequestedCouple?: boolean;
};

export type CoupleDecision = {
    /** Couple shot. */
    couple: boolean;
    /** A user message was available and decided the outcome (prompt wording is ignored). */
    decidedByUser: boolean;
    reason: string;
};

/**
 * Returns the couple decision when the user's message is known. When it is unknown (e.g. a
 * companion-initiated photo), `decidedByUser` is false and callers keep their existing logic.
 */
export function decideCoupleFromUser({ userMessage, previousWasRequestedCouple = false }: CoupleDecisionInput): CoupleDecision {
    const msg = (userMessage || '').trim();
    if (!msg) return { couple: false, decidedByUser: false, reason: 'no user message' };
    if (userAsksForCouple(msg)) return { couple: true, decidedByUser: true, reason: 'user asked for both of us' };
    if (previousWasRequestedCouple && CONTINUATION_RE.test(msg) && !/\b(you|yourself|ur|u)\b/i.test(msg.replace(/\b(can|could|would|will) you\b/gi, ''))) {
        return { couple: true, decidedByUser: true, reason: 'continuation of a requested couple photo' };
    }
    return { couple: false, decidedByUser: true, reason: 'user message does not ask for both of us' };
}

/** Removes couple wording that a generated tag/description may carry, for a forced-solo shot. */
export function stripCoupleWording(prompt: string): string {
    return (prompt || '')
        .replace(/^\s*COUPLE:\s*/i, '')
        .replace(/\b(user and companion|companion and user|companion and partner|partner and companion)\s+(together|embracing( warmly)?)\b/gi, 'companion')
        .replace(/\b(romantic couple (scene|moment)|intimate passionate moment|couple moment|heterosexual couple|two people|2 people)\b/gi, 'intimate moment')
        .replace(/,\s*,+/g, ', ')
        .replace(/\s{2,}/g, ' ')
        .trim();
}

type HistoryRow = { role: string; content: string | null; metadata?: any };

/**
 * Was the previous delivered image a couple shot the user explicitly asked for?
 * `rows` are recent messages, NEWEST FIRST. Rows newer than (and including) the current user message are skipped.
 */
export function previousImageWasRequestedCouple(rows: HistoryRow[], currentUserMessage?: string | null): boolean {
    const cur = (currentUserMessage || '').trim();
    let start = 0;
    if (cur) {
        const idx = rows.findIndex(r => r.role === 'user' && (r.content || '').trim() === cur);
        if (idx >= 0) start = idx + 1;
    }
    for (let i = start; i < rows.length; i++) {
        const r = rows[i];
        const content = r.content || '';
        if (r.role !== 'assistant' || !/\[\s*IMAGE[\s:]/i.test(content)) continue;
        const meta = typeof r.metadata === 'string' ? safeJson(r.metadata) : (r.metadata || {});
        if (meta?.imageError) return false; // last image attempt was not delivered
        if (!/\[\s*IMAGE:\s*COUPLE:/i.test(content)) return false; // last delivered image was solo
        const askedBy = rows.slice(i + 1).find(x => x.role === 'user');
        return !!askedBy && userAsksForCouple(askedBy.content || '');
    }
    return false;
}

function safeJson(s: string): any {
    try { return JSON.parse(s); } catch { return {}; }
}
