/**
 * Object focus for image requests.
 *
 * Ari: "Asking to see a specific object in the descriptive scene that was previously
 * mentioned is not honored." The companion describes a cake / dress / beach umbrella,
 * the user says "show me the cake" or "let me see it", and we sent a generic selfie.
 *
 * This resolves which object the user means (from their message, or for "it/that"
 * from the companion's recent messages) and returns a prompt that makes that object
 * the subject. Pure functions: no I/O, no model calls.
 */

export type ObjectFocusMode = 'object' | 'worn';

export type ObjectFocus = {
    /** Descriptive phrase, e.g. "three-tier lemon cake with fresh berries". */
    phrase: string;
    /** Head noun, e.g. "cake". */
    head: string;
    /** 'worn' = clothing/jewelry shown on the companion; 'object' = the thing itself is the subject. */
    mode: ObjectFocusMode;
    /** Where the object came from. */
    source: 'user' | 'history';
};

// Things worn by the companion: show them on her/him, outfit clearly visible.
export const WORN_NOUNS = [
    'dress', 'sundress', 'gown', 'skirt', 'top', 'blouse', 'outfit', 'lingerie', 'bikini', 'swimsuit', 'bathing suit',
    'shoes', 'heels', 'boots', 'sneakers', 'sandals', 'jacket', 'coat', 'sweater', 'hoodie', 'cardigan', 'jeans',
    'shorts', 'robe', 'pajamas', 'pjs', 'nightgown', 'necklace', 'earrings', 'ring', 'bracelet', 'watch', 'hat',
    'scarf', 'sunglasses', 'glasses', 'suit', 'tie', 'shirt', 'tank top', 'crop top', 'leggings', 'costume',
    'uniform', 'apron', 'tattoo', 'nails', 'manicure', 'makeup', 'haircut', 'hairstyle',
];

// Things that are the subject themselves.
const OBJECT_NOUNS = [
    // food & drink
    'cake', 'cupcake', 'cupcakes', 'cookies', 'cookie', 'pie', 'pasta', 'pizza', 'dinner', 'breakfast', 'lunch', 'brunch',
    'meal', 'dish', 'dessert', 'cocktail', 'drink', 'wine', 'coffee', 'latte', 'tea', 'soup', 'salad', 'sushi', 'bread',
    'croissant', 'pancakes', 'waffles', 'smoothie', 'ice cream', 'chocolate', 'cheesecake', 'tart', 'muffin', 'muffins',
    // flowers & gifts
    'bouquet', 'flowers', 'roses', 'rose', 'tulips', 'sunflowers', 'gift', 'present', 'card', 'letter', 'candle', 'candles',
    // things & places
    'beach umbrella', 'umbrella', 'painting', 'paintings', 'canvas', 'sketch', 'sketches', 'drawing', 'drawings', 'artwork', 'design', 'designs', 'blueprint', 'blueprints', 'mockup', 'mockups', 'sculpture', 'vase', 'book',
    'guitar', 'piano', 'car', 'bike', 'motorcycle', 'boat', 'room', 'bedroom', 'kitchen', 'garden', 'balcony', 'patio',
    'view', 'sunset', 'sunrise', 'beach', 'pool', 'lake', 'ocean', 'waves', 'mountains', 'tree', 'christmas tree',
    'snowman', 'sandcastle', 'fireplace', 'tent', 'cabin', 'picnic', 'blanket', 'table', 'plant', 'plants', 'houseplant',
    'puppy', 'dog', 'cat', 'kitten', 'bird', 'horse', 'fish', 'aquarium', 'pumpkin', 'pumpkins', 'decorations',
    'lantern', 'lanterns', 'fireworks', 'stars', 'moon', 'rainbow', 'shell', 'seashell', 'shells', 'kite', 'bonfire',
];

const ALL_NOUNS = [...WORN_NOUNS, ...OBJECT_NOUNS].sort((a, b) => b.length - a.length);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NOUN_ALT = ALL_NOUNS.map(esc).join('|');

// Self / body / person references are not objects: leave those to the normal selfie and explicit-gate logic.
const NOT_AN_OBJECT = /^(?:you|u|ya|yourself|urself|me|us|face|body|self|smile|eyes|hair|legs|butt|ass|boobs|tits|breasts|chest|abs|feet|skin|lips|back|pic|photo|picture|selfie|image|way|rest|thing|things|one|other|real you|look)$/i;

const SEE_VERB = String.raw`(?:show me|show us|lemme see|let me see|let me have a look at|can i see|could i see|may i see|i want to see|i wanna see|i'd love to see|i would love to see|wanna see|want to see|send (?:me )?(?:a |another )?(?:pic|photo|picture|snap|image) of|(?:a |another )?(?:pic|photo|picture|snap|image) of|see)`;
const DETERMINER = String.raw`(?:the|that|this|those|these|your|ur)`;
const STOP_AFTER = /\b(?:please|pls|plz|babe|baby|honey|love|now|too|again|already|you|u|ya|for me|real quick|right now|when|if|so|and|or|with|from|at|in|on)\b/i;

/** Pronoun-only ask: "let me see it", "show me that", "pic of it?" */
const PRONOUN_ASK = new RegExp(String.raw`\b(?:${SEE_VERB}|send(?: me)?|share)\s+(?:it|that|them|those|this|these)(?=\s*(?:[.!?,)]|$|\s+(?:please|pls|plz|babe|baby|honey|love|now|too|again|for me|real quick|right now|already)\b))`, 'i');
/** Noun ask: "show me the cake", "can I see that beach umbrella", "pic of your dress" */
const NOUN_ASK = new RegExp(String.raw`\b${SEE_VERB}\s+${DETERMINER}\s+([a-z][a-z' -]{1,40})`, 'i');

function cleanNounPhrase(raw: string): string {
    let s = raw.toLowerCase().replace(/[^a-z' -]/g, ' ').trim();
    const stop = s.match(STOP_AFTER);
    if (stop && stop.index !== undefined) s = s.slice(0, stop.index);
    return s.split(/\s+/).filter(Boolean).slice(0, 4).join(' ').trim();
}

function findKnownHead(phrase: string): string | null {
    const m = phrase.match(new RegExp(String.raw`\b(${NOUN_ALT})\b`, 'i'));
    return m ? m[1].toLowerCase() : null;
}

function modeFor(head: string): ObjectFocusMode {
    return WORN_NOUNS.includes(head) ? 'worn' : 'object';
}

/** Strips [IMAGE: ...] / [EMAIL: ...] style tags so we read only what the companion said. */
function stripTags(text: string): string {
    return (text || '').replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Pulls a descriptive phrase around `head` from the text, e.g.
 * "I baked a three-tier lemon cake with fresh berries!" -> "three-tier lemon cake with fresh berries".
 */
export function extractDescriptivePhrase(text: string, head: string): string | null {
    const t = stripTags(text);
    const headRe = esc(head).replace(/\\ /g, '\\s+');
    const re = new RegExp(String.raw`((?:[a-z0-9'-]+[ ,]+){0,6})(${headRe}(?:e?s)?)\b((?:\s+(?:with|of|in|on|covered in|topped with|made of)\s+(?:[a-z0-9'-]+\s*){1,5})?)`, 'gi');
    let last: RegExpExecArray | null = null;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t)) !== null) last = m;
    if (!last) return null;
    // Keep only the words after the last determiner/possessive ("I baked a lemon" -> "lemon").
    const before = last[1].replace(/,/g, ' ').trim().split(/\s+/).filter(Boolean);
    let start = 0;
    before.forEach((w, i) => { if (/^(?:a|an|the|my|this|that|our|some|your|his|her|these|those|its)$/i.test(w)) start = i + 1; });
    const adjectives = before.slice(start).filter(w => !/^(?:is|was|are|were|and|i|i'm|im|just|so|very|really|it|it's|got|made|baked|bought|wearing|wore|in|on|at|to|for|with|of)$/i.test(w));
    const tail = last[3].trim().split(/[.!?]/)[0].split(/\s+/).slice(0, 6).join(' ');
    const phrase = [adjectives.join(' '), last[2], tail].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    return phrase.length > 1 ? phrase.slice(0, 90) : null;
}

/** Last known object noun mentioned in the text (by position). */
function lastKnownNoun(text: string): string | null {
    const t = stripTags(text);
    const re = new RegExp(String.raw`\b(${NOUN_ALT})\b`, 'gi');
    let found: string | null = null;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t)) !== null) found = m[1].toLowerCase();
    return found;
}

/**
 * @param userMessage current user message
 * @param recentAssistantTexts companion messages, NEWEST FIRST (the reply being sent now may be included)
 */
export function resolveObjectFocus(userMessage: string, recentAssistantTexts: string[]): ObjectFocus | null {
    const u = (userMessage || '').trim();
    if (!u) return null;
    const history = recentAssistantTexts.filter(Boolean).slice(0, 6);

    const nounMatch = u.match(NOUN_ASK);
    if (nounMatch) {
        const asked = cleanNounPhrase(nounMatch[1]);
        if (!asked || NOT_AN_OBJECT.test(asked) || NOT_AN_OBJECT.test(asked.split(' ')[0])) return null;
        const head = findKnownHead(asked) || asked.split(' ').slice(-1)[0];
        if (!head || NOT_AN_OBJECT.test(head)) return null;
        // Prefer the companion's richer description of the same thing.
        for (const text of history) {
            const rich = extractDescriptivePhrase(text, head);
            if (rich) return { phrase: rich, head, mode: modeFor(head), source: 'history' };
        }
        // Not in recent history: only trust it if it is a known object noun.
        if (!findKnownHead(asked)) return null;
        return { phrase: asked, head, mode: modeFor(head), source: 'user' };
    }

    if (PRONOUN_ASK.test(u)) {
        for (const text of history) {
            const head = lastKnownNoun(text);
            if (!head) continue;
            const phrase = extractDescriptivePhrase(text, head) || head;
            return { phrase, head, mode: modeFor(head), source: 'history' };
        }
    }
    return null;
}

/** Prompt that features the object. Keeps the planner's prompt only when it already talks about the object. */
export function buildObjectFocusPrompt(original: string, focus: ObjectFocus): string {
    const body = (original || '').replace(/^\s*\[?\s*IMAGE\s*:\s*/i, '').replace(/\]\s*$/, '').trim();
    const withoutPrefix = body.replace(/^[A-Z_]{2,15}:\s*/, '');
    const mentionsHead = new RegExp(String.raw`\b${esc(focus.head)}`, 'i').test(withoutPrefix);
    if (focus.mode === 'worn') {
        const lead = `(wearing ${focus.phrase}:1.4), the ${focus.head} clearly visible and in focus, framed to show the ${focus.head}`;
        return withoutPrefix ? `${lead}, ${withoutPrefix}` : lead;
    }
    const lead = `OBJECT: (${focus.phrase}:1.4), photo focused on the ${focus.head}, the ${focus.head} is the main subject, centered and in sharp focus, natural light, photorealistic`;
    return mentionsHead && withoutPrefix ? `${lead}, ${withoutPrefix}` : lead;
}

/** Negatives for object-focused shots (kept short; callers put it first because negatives are cut at 1024 chars). */
export const OBJECT_FOCUS_NEGATIVE = "person, people, human, face, portrait, selfie, model posing";

/** Cheap pre-check so callers only read history when the user is asking to see something. */
export function looksLikeObjectAsk(userMessage: string): boolean {
    const u = userMessage || '';
    return NOUN_ASK.test(u) || PRONOUN_ASK.test(u);
}
