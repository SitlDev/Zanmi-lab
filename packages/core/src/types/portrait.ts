import { getAIBackground } from '../constants/ai-backgrounds';
import { adultAvatarImagePath, isUnder25AvatarId, toAdultAvatarId } from '../constants/adult-avatars';

export type Gender = 'f' | 'm' | 'nb';

export type SkinTone = 'fair' | 'medium' | 'tan' | 'brown' | 'deep';

export type FaceShape =
    | 'round'
    | 'square'
    | 'angular'
    | 'soft'
    | 'bold'
    | 'delicate'
    | 'defined'
    | 'classic'
    | 'sharp'
    | 'refined';

export interface Portrait {
    id: string;
    gender: Gender;
    skin: SkinTone;
    hair: string;
    hairStyle: string;
    features: FaceShape;
    name?: string;
    imageUrl?: string;
    ageGroup?: '18-19' | '20s' | '30s' | '40s' | '50s' | '60s';
    lifeStory?: string;
    familyHistory?: string;
    career?: string;
    goal?: string;
    relationshipStatus?: string;
    timezone?: string;
}

export const getAvatarsByAgeAndGender = (gender: Gender, age: number): Portrait[] => {
    let group: Portrait['ageGroup'] = '20s';
    if (age <= 19) group = '18-19';
    else if (age < 30) group = '20s';
    else if (age < 40) group = '30s';
    else if (age < 50) group = '40s';
    else if (age < 60) group = '50s';
    else group = '60s';

    const gKey = gender === 'f' ? 'f' : 'm';
    const ageKey = group.replace('-', '_');

    // Generate 16 avatars for this group
    return Array.from({ length: 16 }, (_, i) => {
        const id = `${gKey}_${ageKey}_${i + 1}`;
        const background = getAIBackground(id);
        return {
            id,
            gender,
            skin: 'medium', // Placeholder
            hair: 'natural',
            hairStyle: 'varied',
            features: 'classic',
            ageGroup: group,
            // Under-25 groups display their 30s equivalent (see constants/adult-avatars).
            imageUrl: adultAvatarImagePath(id),
            ...background
        };
    });
};

/** Returns dedicated fluid/androgynous portraits.
 *  Age groups with real NB PNGs use them; others fall back to a shuffled mix. */
export const getFluidAvatars = (age: number): Portrait[] => {
    let group: Portrait['ageGroup'] = '20s';
    if (age <= 19) group = '18-19';
    else if (age < 30) group = '20s';
    else if (age < 40) group = '30s';
    else if (age < 50) group = '40s';
    else if (age < 60) group = '50s';
    else group = '60s';

    // Age groups that have dedicated NB portrait files.
    // 50s and 60s pending next generation batch (flirty/casual style).
    const NB_COUNTS: Partial<Record<Exclude<Portrait['ageGroup'], undefined>, number>> = {
        '18-19': 3,
        '20s':   8,
        '30s':   3,
        '40s':   3,
        '50s':   3,
        '60s':   3,
    };

    const count = NB_COUNTS[group];
    if (count) {
        const ageKey = group.replace('-', '_');
        return Array.from({ length: count }, (_, i) => {
            const id = `nb_${ageKey}_${i + 1}`;
            const background = getAIBackground(id);
            return {
                id,
                gender: 'nb' as Gender,
                skin: 'medium',
                hair: 'natural',
                hairStyle: 'varied',
                features: 'soft',
                ageGroup: group,
                imageUrl: adultAvatarImagePath(`nb_${ageKey}_${i + 1}`),
                ...background
            };
        });
    }

    // Fallback: shuffle equal halves of f + m portraits
    const shuffle = <T,>(arr: T[]): T[] => [...arr].sort(() => Math.random() - 0.5);
    const females = getAvatarsByAgeAndGender('f', age);
    const males   = getAvatarsByAgeAndGender('m', age);
    const half    = Math.floor(Math.min(females.length, males.length) / 2);
    return shuffle([...shuffle(females).slice(0, half), ...shuffle(males).slice(0, half)]);
};

export const getPortraitById = (id: string, gender: Gender, age: number): Portrait | null => {
    // Auto-correct gender if id starts with 'm', 'f', or 'nb' to prevent gender mismatches
    let effectiveGender = gender;
    if (id && (id.startsWith('m_') || id.startsWith('m'))) effectiveGender = 'm';
    else if (id && (id.startsWith('nb_') || id.startsWith('nb'))) effectiveGender = 'nb';
    else if (id && (id.startsWith('f_') || id.startsWith('f'))) effectiveGender = 'f';

    const portraits = effectiveGender === 'nb' ? getFluidAvatars(age) : getAvatarsByAgeAndGender(effectiveGender, age);
    const exact = portraits.find(p => p.id === id);
    if (exact) return exact;

    // Legacy Fallback: if 'f1', 'm1', etc. map to index
    const legacyMatch = id.match(/^(f|m|nb)(\d+)$/);
    if (legacyMatch) {
        const index = parseInt(legacyMatch[2]) - 1;
        if (index >= 0 && index < portraits.length) {
            return portraits[index];
        }
    }

    // Search across all gender pools before falling back
    const allPortraits = [...getAvatarsByAgeAndGender('m', age), ...getAvatarsByAgeAndGender('f', age), ...getFluidAvatars(age)];
    const globalMatch = allPortraits.find(p => p.id === id);
    if (globalMatch) return globalMatch;

    return portraits[0] || null;
};

// ── Onboarding selection policy (companions must look 25+) ───────────────────
// The 18-19 group is anchored at "19 year old" and the 20s group at "24 year old"
// (see constants/avatar-visuals.ts), so both are hidden from onboarding selection.
// The files are kept, but every resolver (imageUrl here, avatar-visuals, next.config
// rewrites) shows the matching 30s avatar instead; stored ids are never changed.
export const MIN_ONBOARDING_COMPANION_AGE = 25;
export const HIDDEN_ONBOARDING_AGE_GROUPS: ReadonlyArray<NonNullable<Portrait['ageGroup']>> = ['18-19', '20s'];
/** Youngest age whose avatar group is still selectable (30s group, anchored at 34). */
const YOUNGEST_SELECTABLE_GROUP_AGE = 30;

/** True if a preset avatar id belongs to a group hidden from onboarding (e.g. f_20s_3, nb_18_19_2, legacy f1). */
export const isHiddenOnboardingAvatarId = (id?: string | null): boolean => {
    if (!id) return false;
    if (/^(f|m|nb)_(18_19|20s)_\d+$/.test(id)) return true;
    // Legacy ids (f1, m2, nb3) map to the 20s group
    return /^(f|m|nb)\d+$/.test(id);
};

/**
 * Avatars offered during onboarding. Ages below 30 (25–29) show the youngest
 * selectable group (30s), since the 20s group is anchored under 25.
 */
export const getOnboardingAvatars = (gender: Gender, age: number): Portrait[] => {
    const effectiveAge = Math.max(Number(age) || MIN_ONBOARDING_COMPANION_AGE, YOUNGEST_SELECTABLE_GROUP_AGE);
    const list = gender === 'nb' ? getFluidAvatars(effectiveAge) : getAvatarsByAgeAndGender(gender, effectiveAge);
    return list.filter(p => !isHiddenOnboardingAvatarId(p.id));
};

/**
 * Map a hidden avatar id to a selectable one of the same gender and number
 * (used only when creating/re-creating a companion, never for existing ones).
 */
export const toSelectableOnboardingAvatarId = (id: string, gender: Gender): string => {
    if (!isHiddenOnboardingAvatarId(id)) return id;
    // 30s avatar of the same gender with matching visual-anchor traits. Falls back to <gender>_30s_1.
    const mapped = toAdultAvatarId(id);
    if (!isUnder25AvatarId(mapped)) return mapped;
    const g: Gender = id.startsWith('nb') ? 'nb' : id.startsWith('m') ? 'm' : id.startsWith('f') ? 'f' : gender;
    return `${g}_30s_1`;
};

export const FEMALE_PORTRAITS = getAvatarsByAgeAndGender('f', 25);
export const MALE_PORTRAITS   = getAvatarsByAgeAndGender('m', 25);
export const NB_PORTRAITS     = getFluidAvatars(25);

