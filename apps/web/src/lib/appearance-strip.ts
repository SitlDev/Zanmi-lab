/**
 * The chat model's [IMAGE] text sometimes re-describes her looks ("golden beige skin, long straight jet-black hair")
 * and contradicts the locked identity ("warm golden brown skin, dark espresso wavy hair"). The model then has to
 * pick one, and likeness loses. For her own shots, drop hair / skin / eye color and texture phrases from the scene
 * text; her identity anchor and face reference carry her looks. Hairstyles for the scene ("hair in a bun",
 * "wet hair") stay.
 */
const LOOK_WORDS = String.raw`(?:black|jet|jet-black|raven|ebony|brown|dark|darker|light|lighter|chestnut|espresso|chocolate|caramel|honey|blonde|blond|platinum|golden|beige|bronze|bronzed|olive|tan|tanned|pale|fair|porcelain|ivory|deep|rich|warm|cool|red|auburn|ginger|copper|strawberry|silver|grey|gray|white|blue|green|hazel|amber|emerald|sapphire|long|short|shoulder-length|straight|wavy|curly|coily|kinky|voluminous|sleek|silky|flowing|cascading|thick|wispy|brunette|expressive|bright|sparkling|big|soft|striking|piercing|almond-shaped|doe)`;

const LOOK_PHRASE = new RegExp(
    String.raw`(?:\b(?:with|has|having)\s+)?\b(?:${LOOK_WORDS}[\s-]+){1,5}(?:skin(?:\s+tone)?|complexion|hair|locks|curls|waves|eyes)\b(?:\s+(?:cascading|falling|flowing)\s+(?:past|over|down)\s+(?:(?:her|his|their|the)\s+)?shoulders)?`,
    'gi',
);

export function stripCompanionLooks(sceneText: string): string {
    if (!sceneText) return sceneText;
    return sceneText
        .replace(LOOK_PHRASE, '')
        .replace(/\(\s*(?::[\d.]+)?\s*\)/g, '')
        .replace(/\(\s*,\s*/g, '(')
        .replace(/,\s*(:[\d.]+\))/g, '$1')
        .replace(/\s+,/g, ',')
        .replace(/(?:,\s*){2,}/g, ', ')
        .replace(/\b(a|an)\s+woman\s+,/gi, 'a woman,')
        .replace(/,\s*and\s*(?=,|$)/gi, '')
        .replace(/\band\s*,/gi, ',')
        .replace(/\s{2,}/g, ' ')
        .replace(/^\s*,\s*/, '')
        .replace(/,\s*$/, '')
        .trim();
}
