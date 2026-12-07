/** Run: npx tsx --test src/lib/__tests__/image-prompt-order.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requestLeadClause, requestLeadPrefix } from '../image-prompt-order';

test('the lead is the start of the scene, short, without weights, labels or flags', () => {
    assert.equal(
        requestLeadClause('[IMAGE: sitting on the porch playing an acoustic guitar, wearing a cream knit sweater, golden hour light, warm smile, soft bokeh]'),
        'sitting on the porch playing an acoustic guitar, wearing a cream knit sweater, golden hour light, warm smile',
    );
    assert.equal(
        requestLeadClause('OBJECT: (a self-published visual zine:1.4), photo focused on the zine, on her desk | explicit=false'),
        'a self-published visual zine, photo focused on the zine, on her desk',
    );
    assert.equal(requestLeadClause('photorealistic, 8k uhd, holding a three-tier lemon cake'), 'holding a three-tier lemon cake');
    assert.equal(requestLeadClause(''), '');
});

test('a long first clause is cut to the word limit, never dropped', () => {
    const lead = requestLeadClause('standing at the drafting table pointing at the blueprint of the new eco friendly community center lobby with the big skylight and the reading nook', 12);
    assert.equal(lead.split(' ').length, 12);
    assert.ok(lead.startsWith('standing at the drafting table'));
});

test('the request now sits inside the first 77 CLIP tokens of an SDXL prompt', () => {
    const scene = 'sitting on the porch playing an acoustic guitar, wearing a cream knit sweater';
    const gender = 'beautiful woman, female, ';
    const appearance = '(long wavy auburn hair, green eyes, light freckles, slim athletic build, 34 years old:1.2), ';
    const quality = 'photorealistic, hyperrealistic, RAW photo, ultra detailed skin texture, 8k uhd, dslr, natural lighting, film grain, ';
    const prompt = requestLeadPrefix(requestLeadClause(scene), 1.2) + gender + appearance + quality + scene;
    const tokensBefore = (s: string) => (s.slice(0, s.indexOf('guitar')).match(/[A-Za-z0-9]+|[^\sA-Za-z0-9]/g) || []).length;
    assert.ok(tokensBefore(prompt) < 20, `guitar at token ~${tokensBefore(prompt)}`);
    assert.equal(requestLeadPrefix('', 1.2), '');
    assert.equal(requestLeadPrefix('a cake'), 'a cake, ');
});
