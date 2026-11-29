/**
 * Selfie hands: stop every selfie being "holding a coffee mug".
 *
 * The coffee came from three places: the chat model's IMAGE tags, the prop extractor matching
 * "coffee"/"tea"/"mug" anywhere in her own chat text, and the café setting. Now:
 *  - a drink stays in a selfie only when the user asked for it this turn or she's actually at a café/bar;
 *  - otherwise drink props are stripped and the free hand gets either a natural gesture (most often)
 *    or an object that fits what she's doing (a pencil at her desk, a water bottle after the gym).
 */

// The lookahead keeps hair/skin colors ("dark espresso hair", "mocha skin") out of it.
const DRINK_WORDS = String.raw`(?:(?:coffee|latte|cappuccino|espresso|americano|mocha|macchiato|tea|matcha|chai|hot chocolate|cocoa)(?:\s+(?:mug|cup|teacup))?|mug|teacup|to-go cup|takeaway cup)(?!\s+(?:brown|hair|skin|eyes?|tones?|colou?red|locks|curls|waves|complexion))`;

/** The user asked for the drink in this turn's message. */
const USER_WANTS_DRINK_RE = new RegExp(String.raw`\b${DRINK_WORDS}s?\b`, 'i');
/** She's somewhere a drink in hand is the point of the photo. */
const DRINK_SETTING_RE = /\b(caf[eé]|coffee ?shop|coffeehouse|tea ?house|tea room|starbucks|barista|bar|pub|brunch)(?![a-z])/i;

/** Phrases that put a hot drink in her hand. Removed up to the next comma or "and". */
const DRINK_PHRASE_RES: RegExp[] = [
    new RegExp(String.raw`\b(?:while |gently |casually )?(?:holding|cradling|clutching|sipping(?: from)?|drinking|with|carrying|grasping)\s+(?:(?:a|an|her|his|their|my|the|some|one|two|both)\s+)?(?:[\w-]+\s+){0,5}?${DRINK_WORDS}s?\b(?:\s+(?:with|of|in|on|filled)\s+[^,;()]*)?`, 'gi'),
    new RegExp(String.raw`\b(?:a|an|her|his|my|the)?\s*(?:[\w-]+\s+){0,3}?${DRINK_WORDS}s?\s+in\s+(?:her|his|their|my|one|both)\s+hands?\b`, 'gi'),
    new RegExp(String.raw`\b(?:steaming|warm|hot|ceramic|artisan)\s+(?:[\w-]+\s+){0,3}?${DRINK_WORDS}s?(?:\s+with latte art)?\b`, 'gi'),
    /\blatte art\b/gi,
];

export function selfieDrinkAllowed(userMessage: string, sceneText: string): boolean {
    return USER_WANTS_DRINK_RE.test(userMessage || '') || DRINK_SETTING_RE.test(userMessage || '') || DRINK_SETTING_RE.test(sceneText || '');
}

export function stripDrinkProps(text: string): string {
    let s = text || '';
    for (const re of DRINK_PHRASE_RES) s = s.replace(re, '');
    return s
        .replace(/\(\s*(?::[\d.]+)?\s*\)/g, '')
        .replace(/\(\s*,\s*/g, '(')
        .replace(/,\s*(:[\d.]+\))/g, '$1')
        .replace(/\s+,/g, ',')
        .replace(/(?:,\s*){2,}/g, ', ')
        .replace(/\s{2,}/g, ' ')
        .replace(/^\s*,\s*/, '')
        .replace(/,\s*$/, '')
        .trim();
}

/** Something already fills her hands (not a drink): leave it alone. */
const HANDS_ALREADY_BUSY_RE = /\b(holding|cradling|carrying|clutching|gripping|hugging|petting|playing (?:the |a )?\w+|strumming|painting|sketching|knitting|typing|cooking|stirring|chopping|peace sign|waving|hand on|hands on|blowing a kiss|tucking (?:her |his |their )?hair)\b/i;

type PropRule = { re: RegExp; props: string[] };

/** Objects with a reason to be there, matched to what she's doing. One hand, arm's-length selfie. */
const SCENE_PROPS: PropRule[] = [
    { re: /\b(kitchen|cooking|baking|bake|stove|recipe|pasta|dinner prep)\b/i, props: [
        'free hand holding a wooden spoon mid-taste, a little sauce on it',
        'free hand holding up a tray of fresh-baked cookies',
        'free hand holding a bunch of fresh basil from the counter',
    ] },
    { re: /\b(gym|workout|work out|fitness|pilates|yoga|run|running|jog|training|treadmill)\b/i, props: [
        'free hand holding a water bottle after the workout, slightly flushed',
        'small towel over one shoulder, free hand pushing damp hair back',
        'free hand holding a rolled-up yoga mat',
    ] },
    { re: /\b(office|desk|work|working|studio|drafting|design|sketch|laptop|meeting|study|studying|homework|class)\b/i, props: [
        'free hand holding a pencil she was sketching with',
        'free hand tapping a pen against the chin, thinking',
        'free hand holding up a sticky note with a little doodle',
    ] },
    { re: /\b(garden|gardening|plants?|greenhouse|backyard|patio)\b/i, props: [
        'free hand holding a fresh-cut rose from the garden',
        'free hand holding a small potted succulent she just repotted, a bit of soil on the fingers',
    ] },
    { re: /\b(farmers?'? ?market|market|grocery|groceries|shopping)\b/i, props: [
        'free hand holding a ripe peach from the market',
        'free hand holding a small bouquet of market flowers',
        'canvas tote bag over the shoulder, free hand holding a fresh baguette',
    ] },
    { re: /\b(beach|shore|ocean|coast|pool)\b/i, props: [
        'free hand holding a seashell she just found',
        'free hand holding a wide-brim sun hat against the breeze',
        'sunglasses pushed up into the hair, free hand shading the eyes',
    ] },
    { re: /\b(park|trail|hike|hiking|walk|walking|forest|mountain|lake|outdoors?|nature)\b/i, props: [
        'free hand holding a wildflower just picked along the path',
        'free hand holding sunglasses just taken off',
        'free hand holding a small trail map',
    ] },
    { re: /\b(car|driving|road ?trip|parked)\b/i, props: [
        'parked, free hand resting on the steering wheel',
        'free hand holding the car keys',
    ] },
    { re: /\b(music|guitar|piano|record|vinyl|concert|headphones)\b/i, props: [
        'free hand holding a vinyl record sleeve',
        'headphones around the neck, free hand adjusting one ear cup',
    ] },
    { re: /\b(art|paint|painting|canvas|drawing)\b/i, props: [
        'free hand holding a paintbrush, a smudge of paint on the knuckles',
    ] },
    { re: /\b(bed|bedroom|couch|sofa|living room|home|cozy|blanket|morning|night|evening|lazy)\b/i, props: [
        'free hand holding a paperback, thumb keeping the page',
        'free hand pulling a soft blanket up around the shoulders',
        'free hand holding the TV remote, mid-show',
        'free hand holding a handwritten note',
    ] },
];

/** No object: what a hand naturally does in a selfie. */
const GESTURES = [
    'free hand tucking a strand of hair behind the ear',
    'chin resting lightly on the free hand',
    'free hand making a playful peace sign',
    'free hand covering a laugh',
    'free hand waving at the camera',
    'free hand resting on the collarbone',
    'blowing a kiss with the free hand',
    'free arm relaxed at her side, natural relaxed shoulders',
];

function hash(s: string): number {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

/**
 * Pick what her free hand is doing. About 60% a gesture, 40% an object that fits the scene
 * (gesture only when nothing in the scene suggests an object). Seeded so a resend is stable.
 */
export function pickSelfieHands(sceneText: string, seed: string): string {
    const h = hash(seed || sceneText || 'selfie');
    const rule = SCENE_PROPS.find((r) => r.re.test(sceneText || ''));
    if (rule && h % 10 < 4) return rule.props[(h >>> 4) % rule.props.length];
    return GESTURES[(h >>> 8) % GESTURES.length];
}

export type SelfieHandsResult = { prompt: string; hands: string | null; strippedDrink: boolean };

/**
 * Apply to a solo SFW selfie prompt. Strips the default coffee/tea unless the user asked or she's at a café/bar,
 * then gives the free hand something to do if nothing already does.
 */
export function varySelfieHands(prompt: string, opts: { userMessage?: string; sceneText?: string; seed: string }): SelfieHandsResult {
    const scene = `${opts.sceneText || ''} ${prompt || ''}`;
    let out = prompt || '';
    let strippedDrink = false;
    if (!selfieDrinkAllowed(opts.userMessage || '', scene)) {
        const stripped = stripDrinkProps(out);
        strippedDrink = stripped !== out;
        out = stripped;
    }
    if (HANDS_ALREADY_BUSY_RE.test(out)) return { prompt: out, hands: null, strippedDrink };
    if (!strippedDrink && selfieDrinkAllowed(opts.userMessage || '', scene) && new RegExp(DRINK_WORDS, 'i').test(out)) {
        return { prompt: out, hands: null, strippedDrink };
    }
    const hands = pickSelfieHands(`${opts.userMessage || ''} ${opts.sceneText || ''} ${out}`, opts.seed);
    return { prompt: out ? `${out}, ${hands}` : hands, hands, strippedDrink };
}

/** Negative tokens when the drink was removed, so the model doesn't put it back. */
export const SELFIE_DRINK_NEGATIVE = 'coffee mug, coffee cup, teacup, latte art, holding a drink';
