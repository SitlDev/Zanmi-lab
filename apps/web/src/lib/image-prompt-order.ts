/**
 * Keep what the user asked for at the front of the photo prompt.
 *
 * SD1.5 / SDXL engines (ModelsLab Juggernaut and fallbacks, Novita SDXL/SD1.5, Segmind SDXL, Prodia) read the
 * prompt through CLIP, which only sees about 77 tokens per chunk, and several APIs cut prompts at 1,024 characters.
 * Zanmi put ~365 characters of gender, appearance and quality words in front of the scene, so the thing the user
 * asked for (a guitar, a cake, a design) landed around token 150-180 and was often never seen by the model.
 *
 * These helpers pull a short "request lead" out of the scene description so callers can put it first.
 * Pure functions: no I/O.
 */

/** Scene-prefix labels the chat model and object focus use ("OBJECT:", "SCENE:"). */
const LABEL_PREFIX = /^\s*(?:OBJECT|SCENE|SOLO|SELFIE|PHOTO)\s*:\s*/i;

/** Words that carry no scene meaning on their own. */
const FILLER = /^(?:a|an|the|photo|picture|image|selfie|of|candid|photorealistic|realistic|8k|uhd|hd|dslr|raw|high|quality|detailed|ultra|natural|lighting|cinematic)$/i;

/**
 * Up to `maxWords` words from the start of the scene description, cut at a clause boundary,
 * with SD weights "(x:1.4)" unwrapped and any "| explicit=true" flag removed.
 * "OBJECT: (a self-published zine:1.4), photo focused on the zine, ..." -> "a self-published zine, photo focused on the zine"
 */
export function requestLeadClause(scenePrompt: string | null | undefined, maxWords = 18): string {
    let s = (scenePrompt || '')
        .replace(/^\s*\[?\s*IMAGE\s*:\s*/i, '')
        .replace(/\]\s*$/, '')
        .replace(/\|\s*explicit\s*=\s*\w+/gi, '')
        .replace(LABEL_PREFIX, '')
        .replace(/\(([^():]+):[\d.]+\)/g, '$1')
        .replace(/[()]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    if (!s) return '';
    const clauses = s.split(/\s*,\s*/).filter(Boolean);
    const out: string[] = [];
    let words = 0;
    for (const c of clauses) {
        const w = c.split(/\s+/).filter(Boolean);
        if (!w.length || w.every((x) => FILLER.test(x))) continue;
        if (words + w.length > maxWords) {
            if (!out.length) out.push(w.slice(0, maxWords).join(' '));
            break;
        }
        out.push(c);
        words += w.length;
    }
    return out.join(', ').trim();
}

/** "lead, " for prompt building, or "" when there is no lead. Weighted for SD engines when `weight` is set. */
export function requestLeadPrefix(lead: string, weight?: number): string {
    const l = (lead || '').trim();
    if (!l) return '';
    return weight ? `(${l}:${weight}), ` : `${l}, `;
}
