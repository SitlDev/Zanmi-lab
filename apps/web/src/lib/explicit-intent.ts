/**
 * Single source of truth for explicit photo intent.
 *
 * Every explicit-wording check in the app is built from the term groups below:
 *   - hasExplicitImageKeywords(userMessage)    the user is asking for an explicit photo
 *   - userMessageWantsExplicitImage(...)       same, plus "more explicit" escalations; direct wording counts for friend photos
 *   - promptIsExplicitImage(imagePrompt)       an [IMAGE: ...] description / image prompt is explicit
 *   - isMaleGenitaliaPrompt(imagePrompt)       male-genitalia detail requested (male anatomy suffix)
 *   - promptDepictsNudity(imagePrompt)         nudity/sex is depicted (anatomy prompts, NSFW storage flag)
 *   - containsExplicitWording(text)            any explicit wording at all (conversation-level checks)
 *   - parseImageTagExplicitFlag / normalizeImageTagExplicitFlags   the chat model's own explicit flag
 *
 * Safety gates are NOT here and must not be built from these lists: the minor-safety patterns in
 * lib/image-safety.ts stay as they are. Group-photo friend detection no longer suppresses explicit
 * user wording — a nude/NSFW ask with a friend stays on the explicit path.
 *
 * Rules:
 *   - "bare" alone never counts; it needs a body word ("bare skin", "bare chest", "bare breasts").
 *   - Broad words ("ass", "butt", "booty", "sex", "dick", "fuck", "making love") count in a USER message
 *     only next to photo wording ("show me your ass", "send a pic of us having sex"). Idioms are removed
 *     first ("kick ass", "badass", "sex appeal", "opposite sex", "comic strip"), so they never count.
 *   - Image prompts are descriptions of a picture, so "sex" etc. count there without photo wording.
 *
 * Only Zanmi+/admin image routing acts on a positive result; free users keep their own gates.
 */

const alt = (terms: readonly string[]) => terms.join('|');
const wordRe = (terms: readonly string[]) => new RegExp(`\\b(?:${alt(terms)})\\b`, 'i');

/** Body words that make "bare" explicit. */
const BARE_BODY = ['skin', 'chest', 'body', 'breasts?', 'naked', 'ass', 'bottom', 'butt', 'nipples?', 'pussy', 'crotch'];

/** Nudity and undressing (unambiguous). */
export const NUDITY_TERMS = [
    'nude', 'nudes', 'nud3s', 'nudity', 'naked', 'topless', 'bottomless', 'unclothed', 'undressed', 'undress', 'undressing',
    'disrobe', 'disrobing', 'strip', 'stripping', 'stripped', 'striptease',
    `bare (?:${alt(BARE_BODY)})`, 'in the nude', 'no clothes', 'without clothes', 'without any clothes', 'clothes off',
    'take off (?:your |my |all )?(?:clothes|bra|panties|underwear|lingerie)', 'take (?:your |my )?clothes off', 'take everything off', 'take off everything',
    'get naked', 'strip naked', 'birthday suit', '(?:lingerie|bra|panties|underwear|shirt) off',
];

/** Female body / genital slang (unambiguous in this app). */
export const FEMALE_BODY_TERMS = [
    'boobs', 'boobies', 'tits', 'titties', 'tiddies', 'breasts', 'nipples?', 'areolas?', 'pussy', 'vagina', 'vulva', 'labia', 'clitoris', 'clit',
];

/** Male genitals (unambiguous core; "dick" is contextual, see below). */
export const MALE_CORE_TERMS = ['penis', 'cock', 'cocks', 'dickhead', 'cockhead', 'testicles', 'scrotum', 'phallus', 'erection', 'erect penis', 'hard-on', 'boner'];

/** Male-genitalia detail for the male anatomy suffix (image prompts). Broad words (balls, shaft, bulge, erect, groin) removed. */
export const MALE_GENITAL_DETAIL_TERMS = [
    ...MALE_CORE_TERMS, 'dick', 'cum', 'cumming', 'ejaculat\\w*', 'penile', 'glans', 'foreskin', 'testis', 'semen',
    'male member', 'male genitalia', 'male groin', 'male crotch', 'male organ', 'male sex organ',
];

/** Generic genital words. */
export const GENITAL_TERMS = ['genitalia', 'genitals', 'exposed genitalia', 'exposed breasts', 'exposed nipples'];

/** Sex acts (unambiguous). Position words that are also costumes/pets ("cowgirl", "doggy") need the position word. */
export const SEX_ACT_TERMS = [
    'intercourse', 'penetrat\\w*', 'blowjob', 'blow job', 'handjob', 'hand job', 'cunnilingus', 'fellatio', 'masturbat\\w*',
    'orgasm\\w*', 'creampie', 'cum', 'cumming', 'spread(?:ing)? (?:her |his |your |my )?legs', 'doggy ?style', 'reverse cowgirl',
    'cowgirl position', 'missionary position', 'tribadism', 'scissoring', 'fingering', 'porn', 'porno', 's3x', 'sexx',
];

/** Meta words that say "explicit". */
export const EXPLICIT_META_TERMS = ['explicit', 'nsfw', 'uncensored', 'xxx'];

/** Broad words: explicit only next to photo wording in a user message (always in an image prompt, after idiom removal). */
export const CONTEXTUAL_TERMS = ['ass', 'butt', 'booty', 'sex', 'sexual', 'dick', 'fuck', 'fucking', 'fck', 'f\\*ck', 'making love', 'make love', 'oral'];

/** Explicit photo phrases. */
export const EXPLICIT_PHOTO_PHRASES = ['show body', 'show your body', 'send nude', 'send a nude', 'send nudes', 'naked photo', 'nude photo', 'nude pic', 'naked pic', 'nude selfie', 'naked selfie'];

/** Idioms removed before any check, so their broad words never count. */
const IDIOMS = new RegExp(
    '\\b(?:' + [
        '(?:kick|kicks|kicked|kicking|bad|smart|half|dumb|lazy|jack|wise|hard|tight|kiss|kissed)[\\s-]?ass(?:ed|es)?',
        'pain in the (?:ass|butt|neck)', 'my ass is (?:tired|sore|frozen)', 'butt of (?:the|a|every) joke', 'butt in', 'butted in',
        'sex appeal', 'sex symbol', 'sex education', 'sex ed', 'sex drive', 'same[\\s-]sex', 'opposite sex', 'sex life', 'sex worker',
        'comic strip', 'strip mall', 'strip steak', 'the strip', 'vegas strip', 'strip of', 'strips of', 'landing strip', 'led strip', 'light strip',
        'explicit (?:about|instructions?|consent|permission)', 'be explicit', 'oral (?:exam|presentation|history|surgery|health|hygiene|care)',
        "don'?t be a dick", 'such a dick', 'what the fuck', 'fuck (?:yes|yeah|off|me up|that|this|it)', 'holy fuck',
    ].join('|') + ')\\b',
    'gi',
);

const STRICT_USER_RE = wordRe([...NUDITY_TERMS, ...FEMALE_BODY_TERMS, ...MALE_CORE_TERMS, ...GENITAL_TERMS, ...SEX_ACT_TERMS, ...EXPLICIT_META_TERMS, ...EXPLICIT_PHOTO_PHRASES]);
const CONTEXTUAL_RE = wordRe(CONTEXTUAL_TERMS);
const PHOTO_CONTEXT_RE = /\b(?:pic|pics|picture|pictures|photo|photos|selfie|selfies|snap|snaps|image|images|shot|show|showing|send|sending|see|view|look at|flash|let me see|turn around|bend over|pose)\b/i;
const PROMPT_RE = wordRe([...NUDITY_TERMS, ...FEMALE_BODY_TERMS, ...MALE_CORE_TERMS, ...GENITAL_TERMS, ...SEX_ACT_TERMS, ...EXPLICIT_META_TERMS, 'sex', 'sexual', 'making love', 'fuck', 'fucking', 'oral', 'dick']);
const NUDITY_DEPICTION_RE = wordRe([...NUDITY_TERMS, ...FEMALE_BODY_TERMS, ...MALE_CORE_TERMS, ...GENITAL_TERMS, ...SEX_ACT_TERMS, 'sex', 'making love', 'fucking', 'dick']);
const MALE_GENITAL_RE = wordRe(MALE_GENITAL_DETAIL_TERMS);

/** Text with idioms removed ("kick ass", "sex appeal", "comic strip"...). */
export function stripExplicitIdioms(text: string | null | undefined): string {
    return (text || '').replace(IDIOMS, ' ');
}

/** The USER's message asks for an explicit photo. */
export function hasExplicitImageKeywords(text: string | null | undefined): boolean {
    const t = stripExplicitIdioms(text);
    if (!t.trim()) return false;
    if (STRICT_USER_RE.test(t)) return true;
    return CONTEXTUAL_RE.test(t) && PHOTO_CONTEXT_RE.test(t);
}

/** "Make it more explicit" style follow-ups. Explicit after ANY recent photo (solo or couple). */
export const EXPLICIT_ESCALATION = /\b(more explicit|even more explicit|a little more explicit|more revealing|less clothes|fewer clothes|less clothing|more skin|show more skin|show more|naughtier|dirtier|spicier|take (?:it|more|something) off|lose the (?:top|bra|dress|shirt|clothes))\b/i;

export function isExplicitEscalation(text: string | null | undefined): boolean {
    return EXPLICIT_ESCALATION.test(text || '');
}

/**
 * The user's own message asks for an explicit photo: an explicit keyword, or an escalation
 * ("more explicit") that follows a recent photo.
 * Direct wording (nude / explicit / NSFW) always counts, including "nude photo of you and a friend".
 * Escalation-only follow-ups ("show more skin") still do not flip a clothed friends photo to NSFW.
 */
export function userMessageWantsExplicitImage(
    userMessage: string | null | undefined,
    opts: { recentPhoto?: boolean; isGroupPhoto?: boolean } = {},
): boolean {
    const msg = (userMessage || '').trim();
    if (!msg) return false;
    if (hasExplicitImageKeywords(msg)) return true;
    if (opts.isGroupPhoto) return false;
    return !!opts.recentPhoto && isExplicitEscalation(msg);
}

/** An image prompt / [IMAGE: ...] description is explicit. */
export function promptIsExplicitImage(prompt: string | null | undefined): boolean {
    return PROMPT_RE.test(stripExplicitIdioms(prompt));
}

/** Image prompt asks for male-genitalia detail. */
export function isMaleGenitaliaPrompt(prompt: string | null | undefined): boolean {
    return MALE_GENITAL_RE.test(stripExplicitIdioms(prompt));
}

/** Image prompt depicts nudity or sex (anatomy prompts, NSFW storage flag). Meta words alone ("explicit") don't count. */
export function promptDepictsNudity(prompt: string | null | undefined): boolean {
    return NUDITY_DEPICTION_RE.test(stripExplicitIdioms(prompt));
}

/** Any explicit wording at all (conversation-level checks; broad words count without photo wording). */
export function containsExplicitWording(text: string | null | undefined): boolean {
    const t = stripExplicitIdioms(text);
    return STRICT_USER_RE.test(t) || CONTEXTUAL_RE.test(t);
}

// ─── The chat model's own explicit flag on [IMAGE] tags ─────────────────────────
//
// Accepted from the model (backward compatible; a tag without a flag means "not flagged"):
//   [IMAGE: description | explicit=true]     (canonical; the system prompt asks for this)
//   [IMAGE explicit=true: description]
//   [IMAGE: description] [EXPLICIT]          (separate marker, applies to the nearest image tag)
// normalizeImageTagExplicitFlags rewrites all of them to the canonical form (or drops the flag),
// so every existing "[IMAGE:" / "[IMAGE: COUPLE:" parser keeps working.

const FLAG_SUFFIX_RE = /\s*\|\s*explicit\s*[=:]\s*(true|false|yes|no)\s*$/i;
const FLAG_PREFIX_RE = /^\s*explicit\s*[=:]\s*(true|false|yes|no)\s*[:|]\s*/i;
const truthy = (v: string) => /^(true|yes)$/i.test(v);

export interface ParsedImagePrompt {
    /** the description without any flag */
    prompt: string;
    /** true / false when the model flagged it, null when there was no flag */
    explicit: boolean | null;
}

/**
 * Parse an image prompt as captured from a tag (client sends what's inside [IMAGE ...]).
 * Handles "desc | explicit=true", "explicit=true: desc", and a full "[IMAGE explicit=true: desc]".
 */
export function parseImageTagExplicitFlag(raw: string | null | undefined): ParsedImagePrompt {
    let s = (raw || '').trim();
    let explicit: boolean | null = null;
    const fullTag = s.match(/^\[\s*IMAGE\s+explicit\s*[=:]\s*(true|false|yes|no)\s*:\s*([\s\S]*?)\]?\s*$/i);
    if (fullTag) {
        explicit = truthy(fullTag[1]);
        s = fullTag[2].trim();
    }
    const pre = s.match(FLAG_PREFIX_RE);
    if (pre) {
        explicit = truthy(pre[1]);
        s = s.slice(pre[0].length).trim();
    }
    const suf = s.match(FLAG_SUFFIX_RE);
    if (suf) {
        explicit = truthy(suf[1]);
        s = s.slice(0, suf.index).trim();
    }
    if (/\[\s*EXPLICIT\s*\]/i.test(s)) {
        explicit = true;
        s = s.replace(/\s*\[\s*EXPLICIT\s*\]\s*/gi, ' ').trim();
    }
    return { prompt: s, explicit };
}

/**
 * Rewrite model output to canonical tags. keepFlag=false (free users) drops every flag.
 * Returns the text and whether any tag ended up flagged.
 */
export function normalizeImageTagExplicitFlags(text: string, keepFlag: boolean): { text: string; flagged: boolean } {
    if (!text || typeof text !== 'string') return { text, flagged: false };
    let flagged = false;
    const hasMarker = /\[\s*EXPLICIT\s*\]/i.test(text);
    let out = text.replace(/\s*\[\s*EXPLICIT\s*\]/gi, '');
    let markerApplied = false;
    out = out.replace(/\[\s*IMAGE(\s+explicit\s*[=:]\s*(?:true|false|yes|no))?\s*:\s*([^\]]*)\]/gi, (_m, prefixFlag: string | undefined, body: string) => {
        const parsed = parseImageTagExplicitFlag(prefixFlag ? `explicit=${prefixFlag.split(/[=:]/)[1].trim()}: ${body}` : body);
        let isExplicit = parsed.explicit === true;
        if (hasMarker && !markerApplied) {
            isExplicit = true;
            markerApplied = true;
        }
        if (isExplicit && keepFlag) {
            flagged = true;
            return `[IMAGE: ${parsed.prompt} | explicit=true]`;
        }
        return `[IMAGE: ${parsed.prompt}]`;
    });
    return { text: out, flagged };
}

/** Canonical explicit suffix for a synthesized tag description. */
export function withExplicitFlag(description: string, explicit: boolean): string {
    return explicit ? `${description} | explicit=true` : description;
}

// ─── Final explicit decision for an image ───────────────────────────────────────

export type ExplicitDecisionSource = 'model' | 'user_list' | 'prompt_list' | 'none';

export interface ExplicitDecisionInput {
    /** Zanmi+ or admin */
    unlocked: boolean;
    isGroupPhoto: boolean;
    /** the chat model's flag: true, false, or null when it gave none */
    modelFlag: boolean | null;
    /** user-message list match (incl. escalations) */
    userListMatch: boolean;
    /** image-prompt list match */
    promptListMatch: boolean;
}

/**
 * Zanmi+/admin: the chat model's flag is the primary decision; the word lists are a backup that can
 * only turn explicit ON (a model "explicit=false" never overrides a list match, and a list miss never
 * overrides a model "true").
 * Group photos: the model flag alone cannot make a friends photo NSFW (everyday friends stay clothed),
 * but the user's own explicit wording ("nude photo of you and a friend") does — that ask stays explicit.
 * Free users: unchanged, only the image prompt counts (and the free-tier gate then keeps it clothed).
 * Every safety gate runs after this regardless of the result.
 */
export function decideExplicitImage(i: ExplicitDecisionInput): { explicit: boolean; source: ExplicitDecisionSource } {
    if (!i.unlocked) return i.promptListMatch ? { explicit: true, source: 'prompt_list' } : { explicit: false, source: 'none' };
    if (i.userListMatch) return { explicit: true, source: 'user_list' };
    if (!i.isGroupPhoto && i.modelFlag === true) return { explicit: true, source: 'model' };
    if (i.promptListMatch) return { explicit: true, source: 'prompt_list' };
    return { explicit: false, source: 'none' };
}
