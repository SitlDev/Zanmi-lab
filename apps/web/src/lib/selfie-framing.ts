/**
 * Selfie framing for companion images.
 *
 * Ari: "No need to hold a camera for a outdoor selfie". Diffusion models read
 * "selfie" (and any "holding a phone/camera" wording) as "draw a person holding a
 * device". For selfies we want the photo itself to be the selfie: an arm's-length
 * POV shot with no phone, camera or other device visible.
 *
 * Mirror selfies are left alone: the phone in the mirror is the point of that shot.
 * If the user explicitly asks to see the companion holding a phone/camera, we keep it.
 */

const SELFIE_RE = /\b(selfies?|self[- ]portrait|front[- ]camera|front[- ]facing camera)\b/i;
const MIRROR_RE = /\bmirror\b/i;

const DEVICE_NOUN = String.raw`(?:smart\s?phone|iphone|cell\s?phone|mobile phone|phone|camera|film camera|35mm camera|dslr|polaroid camera|selfie stick)`;

const DEVICE_ADJ = String.raw`(?:(?:vintage|retro|black|white|silver|pink|new|35mm|film|instant|digital)\s+)*`;

/** User explicitly wants the device in shot ("holding your camera", "with your phone in hand"). */
const USER_WANTS_DEVICE_RE = new RegExp(
    String.raw`\b(?:holding|hold|holds|with)\s+(?:up\s+)?(?:a|an|the|your|ur|my|her|his)?\s*${DEVICE_NOUN}\b|\b${DEVICE_NOUN}\s+in\s+(?:your|her|his|one)?\s*hand\b`,
    'i'
);

/** Prompt wording that makes the model draw a device in hand. */
const DEVICE_WORDING_RES: RegExp[] = [
    // "holding (up) her phone (up/out) (for a selfie) (at arm's length)"
    new RegExp(
        String.raw`\b(?:while\s+)?(?:holding|holds|hold|raising|raises|raised|lifting|lifts|gripping|clutching)\s+(?:up\s+)?(?:a|an|the|her|his|my|their|your)?\s*${DEVICE_ADJ}${DEVICE_NOUN}(?:\s+(?:up|out|aloft|high))?(?:\s+(?:in|with)\s+(?:one|her|his|my|their|an?)?\s*(?:outstretched\s+)?(?:hand|arm))?(?:\s+(?:for|to take)\s+(?:a\s+)?selfie)?`,
        'gi'
    ),
    // "phone in hand", "camera in her hand"
    new RegExp(String.raw`\b${DEVICE_NOUN}\s+in\s+(?:one|her|his|my|their)?\s*hand\b`, 'gi'),
    // "with a phone", "with her camera"
    new RegExp(String.raw`\bwith\s+(?:a|an|the|her|his|my|their)\s+${DEVICE_ADJ}${DEVICE_NOUN}\b`, 'gi'),
    // "taking a selfie with her phone" -> keep "taking a selfie"
    new RegExp(String.raw`\b(?:on|with|using)\s+(?:a|an|the|her|his|my|their)?\s*${DEVICE_ADJ}${DEVICE_NOUN}\b`, 'gi'),
    /\bselfie stick\b/gi,
];

/**
 * Default wording for the other hand. chat.ts removes it when selfie-props gives that hand a gesture or object.
 * Not "out of frame": with the selfie arm also unanchored, models drew a floating hand (Ari, Nov 23 2026).
 */
export const SELFIE_EMPTY_HANDS = 'other arm relaxed at her side, empty hands';

/**
 * Positive framing. Deliberately avoids the words phone/camera so the model doesn't draw one.
 * The selfie arm is named and attached to her shoulder and cut off by the frame edge. Without it the model drew
 * a hand floating at the edge of the frame.
 */
export const SELFIE_FRAMING_POSITIVE =
    `selfie point of view shot taken from arm's length, one arm extended from her shoulder toward the viewer and cut off by the frame edge, slightly above eye level, face and upper body in frame, ${SELFIE_EMPTY_HANDS}`;

/** Negative tokens. Kept short: negative prompts are cut at 1024 chars, so callers put this near the start. */
export const SELFIE_DEVICE_NEGATIVE =
    "holding phone, holding camera, smartphone, cellphone, phone in hand, camera in hand, holding device, visible phone, visible camera, selfie stick, tripod, floating hand, disembodied hand, detached hand, extra hand, extra arm";

export type SelfieFraming = {
    /** This is a selfie we should frame as a device-free POV shot. */
    applies: boolean;
    isMirrorSelfie: boolean;
    userWantsDevice: boolean;
};

export function resolveSelfieFraming(prompt: string, userMessage?: string): SelfieFraming {
    const p = prompt || '';
    const u = userMessage || '';
    const isSelfie = SELFIE_RE.test(p) || SELFIE_RE.test(u);
    const isMirrorSelfie = isSelfie && (MIRROR_RE.test(p) || MIRROR_RE.test(u));
    const userWantsDevice = USER_WANTS_DEVICE_RE.test(u);
    return {
        applies: isSelfie && !isMirrorSelfie && !userWantsDevice,
        isMirrorSelfie,
        userWantsDevice,
    };
}

/** Removes "holding a phone/camera"-style wording from a prompt. */
export function stripSelfieDeviceWording(prompt: string): string {
    let s = prompt || '';
    for (const re of DEVICE_WORDING_RES) s = s.replace(re, '');
    return s
        .replace(/\(\s*(?::[\d.]+)?\s*\)/g, '')
        .replace(/,\s*(:[\d.]+\))/g, '$1')
        .replace(/\(\s*,\s*/g, '(')
        .replace(/\s+,/g, ',')
        .replace(/,\s*,+/g, ', ')
        .replace(/\s{2,}/g, ' ')
        .replace(/^\s*,\s*/, '')
        .replace(/,\s*$/, '')
        .trim();
}

/** Strip device wording and add the arm's-length POV framing. No-op when framing doesn't apply. */
export function applySelfieFraming(prompt: string, framing: SelfieFraming): string {
    if (!framing.applies) return prompt;
    const stripped = stripSelfieDeviceWording(prompt);
    return stripped ? `${stripped}, ${SELFIE_FRAMING_POSITIVE}` : SELFIE_FRAMING_POSITIVE;
}
