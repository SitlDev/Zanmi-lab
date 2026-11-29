import { describeFriend, stripNames, type FriendDetail } from './friend-details';
import { assignFriendGenders, friendLooks } from './friend-looks';

/**
 * Group photos: the companion with her friend(s).
 *
 * Ari: "Companion unable to show a photo of her with her friend or friends."
 * The image pipeline only knew two shapes: solo ("solo 1person", "single person",
 * negatives "2 people, couple") and couple-with-the-user. "with your friends" was
 * either forced solo, or (because of words like "together") rendered as a couple
 * with the user.
 *
 * Rules:
 * - Friends are always adults. Everyday / lifestyle group photos stay fully clothed.
 * - When the user asks for an explicit / NSFW photo WITH a friend, the shot stays a
 *   multi-person group (companion + adult friend) AND stays on the explicit path.
 *   Explicitness is decided in lib/explicit-intent, not by dropping group mode.
 * - If the user puts themselves in the shot ("with me", "of us"), the normal couple
 *   path handles it; group mode stays off.
 * Pure functions: no I/O.
 */

/** 'same' = not stated; caller resolves it to the companion's gender. */
export type FriendGender = 'f' | 'm' | 'nb' | 'mixed' | 'same';

export type GroupPhoto = {
    applies: boolean;
    /** Friends besides the companion (1-3). */
    friendCount: number;
    friendGender: FriendGender;
};

const OFF: GroupPhoto = { applies: false, friendCount: 0, friendGender: 'f' };

const SINGULAR = String.raw`(?:best\s*friend|bestie|bff|friend|girlfriend|gal pal|girl friend|buddy|bro|homie|roommate)`;
const PLURAL = String.raw`(?:best\s*friends|besties|bffs|friends|girlfriends|gal pals|girls|ladies|buddies|bros|homies|boys|guys|squad|crew|friend group|roommates|the gang)`;
const OWNER = String.raw`(?:your|ur|her|his|their|my|the)`;

// "with your friends", "you and your bestie", "pic with the girls", "me and my girls"
const WITH_FRIENDS = new RegExp(String.raw`\b(?:with|and|alongside|plus)\s+(?:all\s+)?${OWNER}\s+(?:(\d|two|three|four)\s+)?(?:(?!\d)[a-z]+\s+)?(${PLURAL}|${SINGULAR})\b`, 'i');
// "you and a female friend", "with a friend", "and a friend" — OWNER does not include "a"/"an"
const WITH_A_FRIEND = new RegExp(String.raw`\b(?:with|and|alongside|plus)\s+(?:a|an|one)\s+(?:(?!\d)[a-z]+\s+){0,2}(${SINGULAR})\b`, 'i');
// "photo of you and a female friend" without a leading with/and sometimes still has this shape
const YOU_AND_A_FRIEND = new RegExp(String.raw`\b(?:you|u)\s+and\s+(?:a|an|one|${OWNER})\s+(?:(?!\d)[a-z]+\s+){0,2}(${SINGULAR})\b`, 'i');
// "two consenting adult women" / "two adult women in one photo"
const TWO_ADULTS = /\b(?:two|2)\s+(?:consenting\s+)?adult\s+(?:women|men|people|females|males)\b/i;
// "you and the girls", "u and ur friends" covered above; "group photo", "squad pic", "girls' night pic"
const GROUP_SHOT = /\b(?:group (?:photo|pic|picture|selfie|shot)|squad (?:photo|pic|picture|selfie)|friends? (?:photo|pic|picture|selfie)|girls'? night (?:photo|pic|picture|selfie)|photo of (?:you and )?(?:your|ur) friends|pic of (?:you and )?(?:your|ur) friends)\b/i;
const FRIENDS_TAG = /^\s*\[?\s*(?:IMAGE\s*:\s*)?FRIENDS\s*:/i;

// "with my friends" in the USER's message means the user's friends; skip that.
const USER_OWN_FRIENDS = new RegExp(String.raw`\b(?:with|and)\s+my\s+(?:\w+\s+)?(?:${PLURAL}|${SINGULAR})\b`, 'i');
// User puts themselves in the shot -> couple path, not group mode.
const USER_IN_SHOT = /\b(?:with me|you and me|you and i|me and you|of us|us together|the two of us|both of us|our (?:photo|pic|picture|selfie)|me in it|join you|i'm in it)\b/i;

const MALE_GROUP = /\b(?:boys|guys|bros|homies|bro|buddy|buddies|male friends?|guy friends?)\b/i;
const FEMALE_GROUP = /\b(?:girls|ladies|gal pals?|girlfriends|girl friends?|female friends?)\b/i;
const MIXED_GROUP = /\b(?:mixed group|guys and girls|girls and guys|boys and girls|girls and boys|men and women|women and men|ladies and gents|a (?:guy|man|male friend|dude) and a (?:girl|woman|female friend|lady)|a (?:girl|woman|female friend|lady) and a (?:guy|man|male friend|dude)|(?:guy|male) and (?:girl|female) friends|(?:girl|female) and (?:guy|male) friends)\b/i;
const NB_GROUP = /\b(?:non-?binary|enby|genderqueer|gender-?fluid|they\/them)\b/i;

const WORD_NUM: Record<string, number> = { two: 2, three: 3, four: 4 };

function userFriendCue(u: string): boolean {
    if (!u) return false;
    if (USER_IN_SHOT.test(u)) return false;
    if (USER_OWN_FRIENDS.test(u) && !WITH_A_FRIEND.test(u) && !YOU_AND_A_FRIEND.test(u) && !GROUP_SHOT.test(u) && !TWO_ADULTS.test(u)) return false;
    return WITH_FRIENDS.test(u) || WITH_A_FRIEND.test(u) || YOU_AND_A_FRIEND.test(u) || GROUP_SHOT.test(u) || TWO_ADULTS.test(u);
}

/** True when this user message asks for the companion with a friend — not the user in the frame. */
export function userAsksForFriendPhoto(userMessage: string | null | undefined): boolean {
    return userFriendCue(userMessage || '');
}

export function detectGroupPhoto(userMessage: string, imagePrompt: string, companionMessage?: string): GroupPhoto {
    const u = userMessage || '';
    const p = imagePrompt || '';
    const c = companionMessage || '';
    const all = `${u} ${p} ${c}`;

    if (USER_IN_SHOT.test(u)) return OFF;

    const userAsks = userFriendCue(u);
    const tagAsks = FRIENDS_TAG.test(p) || WITH_FRIENDS.test(p) || WITH_A_FRIEND.test(p) || YOU_AND_A_FRIEND.test(p) || GROUP_SHOT.test(p) || TWO_ADULTS.test(p);
    // Companion reply only counts with a photo cue ("here's me with my girls!").
    const replyAsks = /\b(?:pic|photo|picture|selfie|snap)\b/i.test(c) && (WITH_FRIENDS.test(c) || WITH_A_FRIEND.test(c) || GROUP_SHOT.test(c));
    if (!userAsks && !tagAsks && !replyAsks) return OFF;

    const source = userAsks ? u : tagAsks ? p : c;
    const withOwned = source.match(WITH_FRIENDS);
    const withA = source.match(WITH_A_FRIEND) || source.match(YOU_AND_A_FRIEND);
    let friendCount = 2;
    if (withOwned) {
        const num = withOwned[1] ? (WORD_NUM[withOwned[1].toLowerCase()] || parseInt(withOwned[1], 10)) : NaN;
        if (Number.isFinite(num) && num > 0) friendCount = num;
        else friendCount = new RegExp(String.raw`^${SINGULAR}$`, 'i').test(withOwned[2]) ? 1 : 2;
    } else if (withA || TWO_ADULTS.test(source)) {
        friendCount = 1;
    }
    if (/\b(?:squad|crew|friend group|the gang|all (?:of )?(?:your|ur|my) friends)\b/i.test(source)) friendCount = Math.max(friendCount, 3);
    friendCount = Math.min(3, Math.max(1, friendCount));

    const friendGender: FriendGender = MIXED_GROUP.test(all) ? 'mixed'
        : NB_GROUP.test(source) ? 'nb'
        : MALE_GROUP.test(source) ? 'm'
        : (FEMALE_GROUP.test(source) || (TWO_ADULTS.test(source) && /\bwomen\b/i.test(source))) ? 'f'
        : (TWO_ADULTS.test(source) && /\bmen\b/i.test(source)) ? 'm'
        : 'same';
    return { applies: true, friendCount, friendGender };
}

/** Resolve "same as companion" friend gender. */
export function resolveFriendGender(group: GroupPhoto, companionGender: 'f' | 'm' | 'nb'): Exclude<FriendGender, 'same'> {
    if (group.friendGender !== 'same') return group.friendGender;
    return companionGender === 'm' ? 'm' : companionGender === 'nb' ? 'mixed' : 'f';
}

export type GroupPromptOpts = {
    /** User asked for an explicit / NSFW photo with the friend(s). */
    explicit?: boolean;
    /** Seed for undescribed friends' looks (e.g. the user message + reply), so each photo gets its own friends. */
    seed?: string;
    /** The companion's look; friends avoid sharing her/his hair. */
    companionLook?: string;
};

/**
 * Prompt with the companion as the main subject plus N adult friends.
 * Keeps the planner's scene text (minus any category prefix).
 * Explicit variant: still adults with distinct faces; does not force clothing.
 */
export function buildGroupPhotoPrompt(
    original: string,
    group: GroupPhoto,
    companionGender?: 'f' | 'm' | 'nb',
    friends?: { names: string[]; friends: FriendDetail[] },
    opts: GroupPromptOpts = {},
): string {
    const body = (original || '').replace(/^\s*\[?\s*IMAGE\s*:\s*/i, '').replace(/\]\s*$/, '').trim();
    const scene = stripNames(body.replace(/^[A-Z_]{2,15}:\s*/, '').trim(), friends?.names || []);
    const explicit = !!opts.explicit;
    const decade: 20 | 30 = explicit ? 30 : 20;
    const poseLine = explicit
        ? 'each friend is a consenting adult who looks 30+, with a clearly different face from the companion, no one looks under 25'
        : 'everyone fully clothed, friendly non-romantic poses';
    const outfitLine = explicit
        ? 'each friend has a clearly different face and body from the companion'
        : 'each friend has a clearly different face, hair and outfit from the companion';
    const clothedLine = explicit ? '' : 'everyone fully clothed in casual everyday outfits, friendly non-romantic poses';
    const leadKind = explicit
        ? `explicit adult NSFW photograph of`
        : `candid group photo of`;

    if (friends && friends.friends.length > 0) {
        const fb: FriendGender = companionGender ? resolveFriendGender(group, companionGender) : group.friendGender;
        const n = friends.friends.length;
        const assigned = assignFriendGenders(n, fb, companionGender || 'f');
        const looks = friendLooks(
            friends.friends.map((f, i) => f.gender ?? assigned[i]),
            opts.seed || scene,
            { omitClothing: explicit, avoid: opts.companionLook, minDecadeIndex: explicit ? 2 : 0 },
        );
        const lead = [
            `${leadKind} ${n + 1} consenting adults`,
            `(the companion as the main subject in the center, in sharp focus:1.3)`,
            ...friends.friends.map((f, i) => `(friend ${i + 1}: ${f.traits.length ? describeFriend(f.gender ? f : { ...f, gender: assigned[i] === 'nb' ? null : (assigned[i] as 'f' | 'm') }, fb, { decade, omitClothing: explicit }) : looks[i]}:1.15)`),
            outfitLine,
            poseLine,
        ].filter(Boolean).join(', ');
        return scene ? `${lead}, ${scene}` : lead;
    }
    const g: FriendGender = companionGender ? resolveFriendGender(group, companionGender) : group.friendGender;
    const n = group.friendCount;
    // Every friend gets her/his/their own look so the model doesn't fill them with the companion's face.
    const looks = friendLooks(
        assignFriendGenders(n, g === 'same' ? 'same' : g, companionGender || 'f'),
        opts.seed || scene,
        { omitClothing: explicit, avoid: opts.companionLook, minDecadeIndex: explicit ? 2 : 0 },
    );
    const lead = [
        `${leadKind} ${n + 1} consenting adults`,
        `(the companion as the main subject in the center, in sharp focus:1.3)`,
        ...looks.map((l, i) => `(friend ${i + 1}, ${n === 1 ? 'beside' : i === 0 ? 'on the left of' : i === 1 ? 'on the right of' : 'behind'} the companion: ${l}:1.15)`),
        outfitLine,
        clothedLine,
        explicit ? 'everyone in the photo is a consenting adult who looks over 25' : '',
    ].filter(Boolean).join(', ');
    return scene ? `${lead}, ${scene}` : lead;
}

/** Count and gender from the described friends (when any were found). */
export function applyFriendDetails(group: GroupPhoto, friends: { friends: FriendDetail[] }): GroupPhoto {
    const list = friends.friends;
    if (!group.applies || list.length === 0) return group;
    const genders = new Set(list.map(f => f.gender).filter(Boolean));
    const friendGender: FriendGender = genders.size === 2 ? 'mixed'
        : genders.size === 1 && list.every(f => f.gender) ? (genders.has('m') ? 'm' : 'f')
        : genders.size === 1 ? (group.friendGender === 'same' ? 'same' : group.friendGender)
        : group.friendGender;
    return { ...group, friendCount: Math.min(3, list.length), friendGender };
}

/** Positive structure tokens for N+1 people (replaces "single person"). */
export function groupStructurePrompt(group: GroupPhoto, companionGender: 'f' | 'm' | 'nb'): string {
    const total = group.friendCount + 1;
    const g = resolveFriendGender(group, companionGender);
    const allSame = (g === 'f' && companionGender === 'f') || (g === 'm' && companionGender === 'm');
    // 'nb' / 'mixed' fall through to the neutral "(N adults)" tag.
    const countTag = allSame ? `(${total} adult ${g === 'm' ? 'men' : 'women'}:1.2)` : `(${total} adults:1.2)`;
    return `(${total} people:1.3), ${countTag}, group of friends, distinct faces, anatomically correct human bodies, natural limbs, 5 fingers per hand`;
}

/** True when the friends include the opposite gender of the companion (so opposite-gender negatives must go). */
export function friendsIncludeOtherGender(group: GroupPhoto, companionGender: 'f' | 'm' | 'nb'): boolean {
    const g = resolveFriendGender(group, companionGender);
    if (g === 'mixed' || g === 'nb') return true;
    if (companionGender === 'nb') return true;
    return (g === 'm') !== (companionGender === 'm');
}

/** Negatives for clothed group shots. Short; callers put it first (negatives are cut at 1024 chars). */
export const GROUP_PHOTO_NEGATIVE = "child, children, kid, teen, teenager, minor, cloned faces, identical faces, same face on everyone, twins, nudity, lingerie, romantic contact between friends";

/** Negatives for explicit group shots: keep CSAM/minor fail-closed; do not ban nudity. */
export const GROUP_PHOTO_EXPLICIT_NEGATIVE = "child, children, kid, teen, teenager, minor, underage, cloned faces, identical faces, same face on everyone, twins, clothes, clothing, jeans, t-shirt, shirt, dress";

/** Strips solo-only tokens from an anchor/prompt fragment. */
export function stripSoloTokens(s: string): string {
    return (s || '')
        .replace(/\b(?:solo 1person|solo|1person|single person|one person|alone)\b/gi, '')
        .replace(/Single consistent character, no duplicates\.?/gi, '')
        .replace(/\s{2,}/g, ' ')
        .replace(/,\s*,+/g, ', ')
        .replace(/^\s*,\s*/, '')
        .replace(/,\s*$/, '')
        .trim();
}
