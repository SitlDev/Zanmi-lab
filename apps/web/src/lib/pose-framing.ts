/**
 * Pose / framing for photo prompts, taken from what the user asked for THIS turn.
 *
 * Before: any "standing" or "full body" anywhere in the IMAGE tag or chat added
 * "full-body shot, standing pose, complete head-to-toe view" to the scene lock, even for
 * "nude photo of you lying on the bed" or a seated café selfie. The explicit expander then
 * read that "standing" as a standing-sex position and injected a wall/lifted couple template
 * into a solo photo.
 *
 * Rules:
 *   1. The current user message wins (lying / sitting / kneeling / standing).
 *   2. Otherwise the companion's IMAGE tag, then the rest of the dialogue.
 *   3. "Full body" adds head-to-toe framing, but never a pose of its own.
 *   4. Nothing said about pose or framing -> null (neutral; the model picks).
 *   5. Selfies drop full-body framing unless the user asked for it.
 */

export type RequestedPose = 'lying' | 'sitting' | 'kneeling' | 'standing';

const LYING_RE = /\b(lying|laying|lie down|lay down|lies down|reclin\w*|sprawled|stretched out|on (?:my|your|her|his|their) back|on (?:my|your|her|his|their) (?:stomach|side)|in bed)\b/i;
const SITTING_RE = /\b(sitting|seated|sit(?:s)? (?:down|on|at|in|by)|sat (?:on|at|in|by)|perched)\b/i;
const KNEELING_RE = /\b(kneeling|kneel(?:s)?|on (?:my|your|her|his) knees)\b/i;
const STANDING_RE = /\b(standing|stand(?:s)? (?:up|by|in|on|at|against|next)|standing up)\b/i;
const FULL_BODY_RE = /\b(full[- ]body|full[- ]length|head[- ]to[- ]toe|entire body|whole body)\b/i;

export function detectRequestedPose(text: string | null | undefined): RequestedPose | null {
    const t = text || '';
    if (!t.trim()) return null;
    // "sitting up in bed" is sitting; "lying in bed" is lying; "in bed" alone counts as lying.
    const sitting = SITTING_RE.test(t);
    if (sitting && !LYING_RE.test(t.replace(/\bin bed\b/gi, ''))) return 'sitting';
    if (LYING_RE.test(t)) return 'lying';
    if (KNEELING_RE.test(t)) return 'kneeling';
    if (STANDING_RE.test(t)) return 'standing';
    return null;
}

export function asksForFullBody(text: string | null | undefined): boolean {
    return FULL_BODY_RE.test(text || '');
}

const POSE_PHRASE: Record<RequestedPose, string> = {
    lying: 'lying down, reclining comfortably, looking at camera',
    sitting: 'sitting comfortably, seated pose, looking towards camera',
    kneeling: 'kneeling pose, looking at camera',
    standing: 'standing pose, looking at camera',
};

export function posePhrase(pose: RequestedPose): string {
    return POSE_PHRASE[pose];
}

export function resolvePoseFraming(opts: {
    userMessage?: string | null;
    prompt?: string | null;
    dialogue?: string | null;
    isSelfie?: boolean;
}): string | null {
    const user = opts.userMessage || '';
    const prompt = opts.prompt || '';
    const dialogue = opts.dialogue || '';

    const pose = detectRequestedPose(user) || detectRequestedPose(prompt) || detectRequestedPose(dialogue);
    const userWantsFullBody = asksForFullBody(user);
    const fullBody = userWantsFullBody || (!opts.isSelfie && (asksForFullBody(prompt) || asksForFullBody(dialogue)));

    const parts: string[] = [];
    if (fullBody) parts.push('full-body shot, complete head-to-toe view');
    if (pose) parts.push(posePhrase(pose));
    return parts.length ? parts.join(', ') : null;
}

/**
 * Standing SEX position (two people). Plain "standing" is a pose, not a sex act, so it no
 * longer turns a solo photo into "woman lifted against wall".
 */
export function isStandingSexAct(text: string | null | undefined): boolean {
    const t = text || '';
    if (/\b(counter|table|desk)\b/i.test(t)) return false;
    return /\b(against the wall|pinned against|lifted (?:up|against)|standing sex|standing (?:position|intercourse|fuck\w*)|legs wrapped around (?:his|my|your|her) (?:waist|hips))\b/i.test(t);
}

/** Pose + camera for a SOLO explicit photo. Never a two-person act. */
export function soloExplicitPose(sceneText: string | null | undefined, userMessage?: string | null): { pose: string; camera: string } {
    const p = detectRequestedPose(userMessage) || detectRequestedPose(sceneText);
    switch (p) {
        case 'lying':
            return { pose: 'solo, lying on the bed, reclining on soft sheets, relaxed sensual pose', camera: 'eye-level view across the bed, whole figure in frame' };
        case 'sitting':
            return { pose: 'solo, sitting, relaxed sensual seated pose', camera: 'eye-level view, whole figure in frame' };
        case 'kneeling':
            return { pose: 'solo, kneeling, sensual pose', camera: 'eye-level view, whole figure in frame' };
        case 'standing':
            return { pose: 'solo, standing, relaxed sensual pose', camera: 'eye-level view, whole figure in frame' };
        default:
            return { pose: 'solo, relaxed sensual pose', camera: 'eye-level view, natural framing' };
    }
}
