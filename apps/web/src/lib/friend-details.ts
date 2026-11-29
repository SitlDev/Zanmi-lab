/**
 * Friend details for group photos.
 *
 * Ari: "Friend description in chat by companion doesn't match the image provided."
 * The companion writes "me with Maya (blonde bob, denim jacket) and Chloe (curly red hair)",
 * but the image prompt only said "two adult women in their 20s".
 *
 * This pulls each friend's look from the FRIENDS: tag, the companion's reply, and (for a
 * friend named but not described this turn) her recent messages: count, gender, hair,
 * outfit, ethnicity/look. Names are only used to tell friends apart; they never reach the prompt.
 *
 * Safety: friends are always adults. A friend whose text has any youth signal (teen, kid,
 * high school, an age under 20, ...) gets NO details from that text, only the generic adult
 * description. Pure functions: no I/O.
 */

export type FriendDetail = {
    gender: 'f' | 'm' | null;
    traits: string[];
    /** Adult age decade if stated (20, 30, 40...). */
    decade: number | null;
};

const STOP_NAMES = new Set([
    'I', 'Im', 'The', 'My', 'Me', 'We', 'Us', 'She', 'He', 'They', 'Her', 'His', 'Their', 'You', 'Your', 'Here', 'There',
    'This', 'That', 'These', 'Those', 'Just', 'So', 'Oh', 'And', 'But', 'Also', 'Then', 'Now', 'Today', 'Tonight',
    'Yesterday', 'Tomorrow', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'January',
    'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December',
    'FRIENDS', 'IMAGE', 'Friends', 'Friend', 'Bestie', 'Girls', 'Guys', 'Babe', 'Baby', 'Honey', 'Love', 'Hey', 'Hi',
    'Look', 'Guess', 'What', 'When', 'Where', 'Who', 'Why', 'How', 'Ok', 'Okay', 'Yes', 'No', 'Lol', 'Omg', 'Wish',
    'Missing', 'Miss', 'Happy', 'Cheers', 'Sending', 'Sent', 'Took', 'Snapped', 'Group', 'Photo', 'Pic', 'Selfie',
    'Brunch', 'Dinner', 'Lunch', 'Breakfast', 'Christmas', 'Halloween', 'Thanksgiving', 'Easter', 'Instagram', 'Gonna',
    'Wanna', 'Got', 'Had', 'Was', 'Were', 'Is', 'Are', 'Had', 'Did', 'Do', 'Can', 'Could', 'Would', 'Should', 'Let',
    'Both', 'All', 'One', 'Two', 'Three', 'Our', 'It', 'Its', 'Of', 'On', 'At', 'In', 'With', 'For', 'To', 'From', 'Not',
    'Such', 'Ugh', 'Aww', 'Haha', 'Thank', 'Thanks', 'Sorry', 'Please', 'Good', 'Night', 'Morning', 'Evening',
]);

const YOUTH = /\b(?:teen\w*|kids?|child(?:ren)?|minors?|underage|school ?girls?|school ?boys?|high ?school\w*|middle ?school\w*|junior high|little (?:girl|boy|sister|brother)s?|young (?:girl|boy)s?|preteen|tween\w*|daughter|son|niece|nephew|baby ?sister|baby ?brother)\b/i;
const AGE_NUM = /\b(\d{1,2})\s*(?:yo|y\/o|years?[ -]old|-year-old|yrs? old)\b/i;
const AGE_DECADE = /\b(?:in (?:her|his|their) (?:early |mid |late )?)(20|30|40|50)s\b/i;

const HAIR_WORDS = String.raw`(?:long|short|shoulder[- ]length|cropped|messy|sleek|wavy|curly|straight|braided|platinum|blonde|blond|brunette|brown|black|red|auburn|ginger|copper|strawberry blonde|pink|silver|grey|gray|purple|blue|lilac|honey|dark|light|jet[- ]black|chestnut|caramel|dyed|bleached|natural|coily|kinky)`;
const HAIR_NOUN = String.raw`(?:hair|bob|lob|pixie cut|pixie|braids|box braids|curls|ponytail|high ponytail|bun|top knot|locs|dreadlocks|afro|buzz cut|buzzcut|fade|undercut|waves|bangs|mullet|man bun)`;
const HAIR_RE = new RegExp(String.raw`\b(?:${HAIR_WORDS}[\s,-]+){1,3}${HAIR_NOUN}\b|\b(?:a |an )?(?:box braids|braids|locs|dreadlocks|an afro|afro|buzz cut|buzzcut|pixie cut|man bun|top knot)\b`, 'gi');

const CLOTHING_NOUN = String.raw`(?:sundress|dress|gown|jacket|denim jacket|leather jacket|bomber jacket|top|crop top|tank top|sweater|hoodie|shirt|t-shirt|tee|button-down|jeans|skirt|mini skirt|blazer|suit|coat|trench coat|overalls|jumpsuit|romper|cardigan|blouse|shorts|pants|trousers|kimono|flannel|vest|beanie|cap|hat|scarf|sneakers|boots|heels|sunglasses)`;
const OUTFIT_RE = new RegExp(String.raw`\b(?:wearing|in|rocking|dressed in|with)\s+(?:a |an |her |his |their |matching |some )?((?:[a-z-]+\s+){0,3}${CLOTHING_NOUN})\b`, 'gi');

const LOOK_RE = /\b(?:african american|east asian|south asian|southeast asian|asian|korean|japanese|chinese|vietnamese|filipina|filipino|indian|latina|latino|latinx|hispanic|middle eastern|arab|persian|scandinavian|irish|italian|mixed[- ]race|biracial|freckles|freckled|glasses|tattoos|tattooed|tall|petite|curvy|athletic|muscular|beard|bearded|mustache|stubble|dimples|nose ring|septum piercing|piercings|tan|tanned|olive skin|dark skin|deep brown skin|fair skin|pale skin|brown skin)\b/gi;

const SKIN_GROUP_RE = /\b(Black|White)\s+(?:woman|man|girl|guy|friend|lady|dude)\b/g;
const BARE_CLOTHING_RE = new RegExp(String.raw`\b((?:[a-z-]+\s+){0,2}${CLOTHING_NOUN})\b`, 'gi');

const FEMALE_RE = /\b(?:she|her|hers|woman|girl|lady|gal)\b/i;
const MALE_RE = /\b(?:he|him|his|man|guy|dude|bro|beard|bearded|mustache)\b/i;

function uniq(list: string[]): string[] {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of list) {
        const v = raw.toLowerCase().replace(/\s+/g, ' ').trim();
        if (v && !seen.has(v)) { seen.add(v); out.push(v); }
    }
    return out;
}

function stripTags(text: string): string {
    return (text || '').replace(/\[\s*(?:EMAIL|PDF|DOCUMENT|VIDEO|NEXT|HAPTICS|PULSE|HEARTBEAT|SENSATION|SET_RESIDENCE)[^\]]*\]/gi, ' ');
}

/** Person-like names: Capitalized, not a stopword, not right after a place preposition. */
export function findFriendNames(text: string, excludeNames: string[] = []): string[] {
    const t = stripTags(text);
    const exclude = new Set(excludeNames.map(n => n.toLowerCase()));
    const names: string[] = [];
    const re = /\b([A-Z][a-z]{2,14})\b/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t)) !== null) {
        const name = m[1];
        if (STOP_NAMES.has(name) || exclude.has(name.toLowerCase())) continue;
        const before = t.slice(Math.max(0, m.index - 12), m.index);
        if (/\b(?:in|at|to|from|near|around|visiting|downtown|of)\s+$/i.test(before)) continue; // "in Paris", "at Nobu"
        const after = t.slice(m.index + name.length, m.index + name.length + 70);
        const ctxBefore = t.slice(Math.max(0, m.index - 40), m.index);
        const personCue = /^\s*(?:\(|,|and\b|&|with\b|who\b|is\b|was\b|has\b|had\b|in a\b|in her\b|in his\b|wearing\b|rocking\b|'s\b)/i.test(after)
            || /\b(?:friends?|bestie|bff|girls|guys|with|and|&|,)\s*$/i.test(ctxBefore);
        if (!personCue) continue;
        if (!names.includes(name)) names.push(name);
    }
    return names.slice(0, 3);
}

/** Text describing one friend: from her name to the next friend's name or the end of the sentence. */
function windowFor(text: string, name: string, others: string[]): string {
    const t = stripTags(text);
    const i = t.search(new RegExp(String.raw`\b${name}\b`));
    if (i < 0) return '';
    let end = t.length;
    for (const o of others) {
        if (o === name) continue;
        const j = t.slice(i + name.length).search(new RegExp(String.raw`\b${o}\b`));
        if (j >= 0) end = Math.min(end, i + name.length + j);
    }
    const sentenceEnd = t.slice(i).search(/[.!?\n]/);
    if (sentenceEnd >= 0) end = Math.min(end, i + sentenceEnd);
    return t.slice(i, Math.min(end, i + 160));
}

function detailFrom(window: string): FriendDetail | null {
    if (!window) return null;
    // Any youth signal: no details from this text at all (caller uses the generic adult description).
    const ageNum = window.match(AGE_NUM);
    if (YOUTH.test(window) || (ageNum && parseInt(ageNum[1], 10) < 20)) return { gender: null, traits: [], decade: null };
    const hair = window.match(HAIR_RE) || [];
    const outfits: string[] = [];
    let m: RegExpExecArray | null;
    const oRe = new RegExp(OUTFIT_RE.source, 'gi');
    while ((m = oRe.exec(window)) !== null) outfits.push(`wearing ${m[1]}`);
    if (!outfits.length) {
        const bRe = new RegExp(BARE_CLOTHING_RE.source, 'gi');
        while ((m = bRe.exec(window)) !== null) {
            let item = m[1].trim();
            while (/^(?:and|with|in|a|an|her|his|their|new|the|wears|wore|wearing|always|usually|she|he|they|has|had|is|was|got|loves|in)\s+/i.test(item)) item = item.replace(/^\S+\s+/, '');
            if (!HAIR_RE.test(item)) outfits.push(`wearing ${item}`);
            HAIR_RE.lastIndex = 0;
        }
    }
    const skin = Array.from(window.matchAll(SKIN_GROUP_RE)).map(x => x[1]);
    const looks = [...(window.match(LOOK_RE) || []), ...skin];
    const gender: 'f' | 'm' | null = MALE_RE.test(window) && !FEMALE_RE.test(window) ? 'm' : FEMALE_RE.test(window) && !MALE_RE.test(window) ? 'f' : null;
    let decade: number | null = null;
    if (ageNum) { const a = parseInt(ageNum[1], 10); if (a >= 20 && a < 70) decade = Math.floor(a / 10) * 10; }
    const dm = window.match(AGE_DECADE);
    if (dm) decade = parseInt(dm[1], 10);
    const cleanHair = hair.map(h => h.replace(/^(?:a|an)\s+/i, ''));
    return { gender, traits: uniq([...looks, ...cleanHair, ...outfits]).slice(0, 5), decade };
}

function hasDetails(d: FriendDetail | null): boolean {
    return !!d && (d.traits.length > 0 || d.gender !== null);
}

/**
 * @param current  this turn's FRIENDS:/image tag and the companion's reply
 * @param history  her recent messages, newest first (only used for friends named this turn but not described)
 * @param excludeNames the companion's own name, the user's name
 */
export function extractFriendDetails(current: string[], history: string[], excludeNames: string[] = []): { names: string[]; friends: FriendDetail[] } {
    const cur = current.filter(Boolean);
    const names: string[] = [];
    for (const t of cur) for (const n of findFriendNames(t, excludeNames)) if (!names.includes(n) && names.length < 3) names.push(n);
    const friends: FriendDetail[] = [];
    for (const name of names) {
        let best: FriendDetail | null = null;
        let youth = false;
        for (const t of [...cur, ...history.filter(Boolean).slice(0, 6)]) {
            const d = detailFrom(windowFor(t, name, names));
            if (!d) continue;
            if (d.traits.length === 0 && d.gender === null && YOUTH.test(windowFor(t, name, names))) youth = true;
            if (hasDetails(d)) { best = best ? { gender: best.gender ?? d.gender, traits: uniq([...best.traits, ...d.traits]).slice(0, 5), decade: best.decade ?? d.decade } : d; }
            if (best && best.traits.length >= 2) break;
        }
        friends.push(youth ? { gender: best?.gender ?? null, traits: [], decade: null } : (best || { gender: null, traits: [], decade: null }));
    }
    return { names, friends };
}

/** "adult woman in her 20s, blonde bob, wearing a denim jacket" */
export function describeFriend(
    d: FriendDetail,
    fallbackGender: 'f' | 'm' | 'nb' | 'mixed' | 'same',
    opts: { decade?: number; omitClothing?: boolean } = {},
): string {
    const g = d.gender ?? (fallbackGender === 'm' ? 'm' : fallbackGender === 'f' ? 'f' : null);
    const decade = opts.decade && opts.decade >= 20
        ? opts.decade
        : (d.decade && d.decade >= 20 ? d.decade : 20);
    const who = g === 'm' ? `adult man in his ${decade}s` : g === 'f' ? `adult woman in her ${decade}s` : `adult in their ${decade}s`;
    const traits = opts.omitClothing
        ? d.traits.filter(t => !/\b(?:wearing|jeans|t-?shirt|tee|dress|jacket|hoodie|shirt|skirt|coat|sweater)\b/i.test(t))
        : d.traits;
    return [who, ...traits].join(', ');
}

/** Removes friend names (and "(description)" right after them) from scene text. */
export function stripNames(scene: string, names: string[]): string {
    if (!names.length) return scene;
    const alt = names.join('|');
    return scene
        .replace(new RegExp(String.raw`\b(?:${alt})\b(?:'s)?(?:\s*\([^)]*\))?`, 'g'), '')
        .replace(/\b(?:with|and|&)\s*(?:,|\band\b|&|\s)*(?=,|$|\b(?:at|in|on|by|near|during|while)\b)/gi, ' ')
        .replace(/\(\s*\)/g, '')
        .replace(/\s+,/g, ',')
        .replace(/,\s*,+/g, ', ')
        .replace(/\s{2,}/g, ' ')
        .replace(/^\s*(?:,|and|with|&)\s*/i, '')
        .replace(/,\s*$/, '')
        .trim();
}
