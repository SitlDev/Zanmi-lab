/**
 * Plain-language description of a delivered image, built from the final (rewritten) scene prompt.
 * Saved with the image message and shown to the chat model as
 * "[You sent a photo: at the beach at sunset, wearing a red sundress, ...]" so she remembers
 * where she was and what she wore. No negative prompt, weights or render tokens.
 */

// Render/quality/technical words that say nothing about the scene.
const TECH = new RegExp(
    '\\b(?:' + [
        'score_\\w+', 'rating_\\w+', 'source_\\w+', 'masterpiece', '(?:best|high|top|ultra)[ -]?quality', 'ultra[ -]?(?:detailed|realistic|hd)',
        'highly detailed', 'hyper[ -]?(?:detailed|realistic)', 'photo[ -]?realistic', 'photorealism', 'realistic', 'realism',
        '8k', '4k', 'uhd', 'hdr', 'hd', 'raw photo', 'dslr', 'film grain', 'bokeh', 'depth of field', 'sharp focus', 'in sharp focus',
        'professional photography', 'award[ -]winning', 'cinematic', 'octane render', 'unreal engine', 'detailed skin', 'natural skin texture',
        'skin pores', 'detailed face', 'detailed eyes', 'beautiful detailed eyes', 'symmetrical face', 'perfect face', 'face matching reference',
        'anatomically correct[^,]*', 'correct anatomy', 'natural limbs', '\\d+ fingers?[^,]*', 'perfect hands', 'proper proportions',
        'body proportions', 'single consistent character', 'consistent character', 'solo', '1girl', '1boy', '1person', '1woman', '1man',
        'authentic candid photo', 'candid lifestyle shot', 'lifestyle photography', 'authentic personal portrait', 'looking at (?:the )?(?:camera|viewer)',
        '\\d+ (?:people|adults)', 'group of friends', 'distinct faces', 'each friend has a clearly different face from the companion',
        'friendly non-romantic poses', 'everyone fully clothed', 'as the main subject(?: in the center)?',
    ].join('|') + ')\\b', 'gi');

function unweight(s: string): string {
    let out = s;
    // (text:1.3) -> text ; [text] -> text ; repeat for nesting
    for (let i = 0; i < 4; i++) {
        out = out.replace(/\(([^()]*?)(?::\s*[\d.]+)?\)/g, '$1').replace(/\[([^\[\]]*?)\]/g, '$1');
    }
    return out.replace(/[()[\]{}]/g, '');
}

export function describeImageForChat(scene: string, opts: { companionGender?: string; withUser?: boolean } = {}): string {
    if (!scene) return '';
    let s = unweight(scene)
        .replace(/\b[A-Z][A-Z_]{2,}:\s*/g, '')                    // category prefixes like FRIENDS: / SELFIE:
        .replace(/Reference image[^.]*\.?/gi, '')
        .replace(/\bfriend \d+:\s*/gi, 'a friend: ')
        .replace(/\bcandid group photo of \d+ adults\b/gi, 'group photo with friends')
        .replace(TECH, '')
        .replace(/\b(?:the )?companion\b/gi, opts.companionGender === 'm' ? 'him' : opts.companionGender === 'nb' ? 'them' : 'her')
        .replace(/\b(?:the )?user partner\b/gi, 'you');
    const seen = new Set<string>();
    const parts = s.split(/[,.;\n]+/)
        .map(p => p.replace(/\s+/g, ' ').replace(/^(?:and|with|,)\s+/i, '').trim())
        .filter(p => p.length > 1 && !/^(?:her|him|them|a|an|the|of|in)$/i.test(p))
        .filter(p => { const k = p.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
    let out = parts.join(', ');
    if (opts.withUser && !/\byou\b/i.test(out)) out = `with you, ${out}`;
    if (out.length > 300) out = out.slice(0, 300).replace(/,[^,]*$/, '').trim();
    return out;
}
