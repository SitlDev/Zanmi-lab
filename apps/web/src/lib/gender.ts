/**
 * Shared gender resolution utility.
 *
 * Derives the canonical AvatarGender from avatar_gender string and avatar_id prefix.
 * Use this everywhere instead of ad-hoc `|| 'f'` fallbacks so the chain is consistent.
 *
 * Priority:
 *   1. avatarGender string (normalized: 'm', 'male', starts-with-m → 'm')
 *   2. avatarId prefix  (m_ / m → 'm', nb_ / nb → 'nb')
 *   3. Final default    'f'
 */

export type AvatarGender = 'm' | 'nb' | 'f';

/**
 * Resolves the canonical gender from a raw avatar_gender string and/or avatar_id.
 * Never returns null or undefined — always 'm', 'nb', or 'f'.
 */
export function resolveGender(
    avatarGender: string | null | undefined,
    avatarId: string | null | undefined
): AvatarGender {
    const g = (avatarGender || '').toLowerCase().trim();

    if (g === 'm' || g === 'male' || g === 'masculine' || g === 'masc' || g === 'man' || g.startsWith('m_') || (g.length > 0 && g[0] === 'm')) return 'm';
    if (g === 'nb' || g === 'nonbinary' || g === 'non-binary' || g.startsWith('nb')) return 'nb';
    if (g === 'f' || g === 'female' || g.startsWith('f')) return 'f';

    // Fall back to avatar_id prefix convention (m1, m_tall, nb1, f2, etc.)
    const id = (avatarId || '').toLowerCase().trim();
    if (id.startsWith('m_') || id.startsWith('m')) return 'm';
    if (id.startsWith('nb_') || id.startsWith('nb')) return 'nb';

    // Safe final default
    return 'f';
}

/** Returns true if the resolved gender is male. */
export function isMaleGender(
    avatarGender: string | null | undefined,
    avatarId?: string | null | undefined
): boolean {
    return resolveGender(avatarGender, avatarId) === 'm';
}

/** Returns true if the resolved gender is non-binary. */
export function isNBGender(
    avatarGender: string | null | undefined,
    avatarId?: string | null | undefined
): boolean {
    return resolveGender(avatarGender, avatarId) === 'nb';
}
