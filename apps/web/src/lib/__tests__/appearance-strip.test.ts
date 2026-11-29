import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stripCompanionLooks } from '../appearance-strip';

test('removes conflicting skin and hair descriptions', () => {
    const s = stripCompanionLooks('a selfie of you, golden beige skin, long straight jet-black hair, wearing a casual light grey hoodie, on the sofa');
    assert.doesNotMatch(s, /beige skin|jet-black hair/);
    assert.match(s, /grey hoodie/);
    assert.match(s, /on the sofa/);
});

test('removes "with ... hair cascading past shoulders" and eye color', () => {
    const s = stripCompanionLooks('A woman with long voluminous wavy hair cascading past shoulders and emerald green eyes, white dress, bedroom');
    assert.doesNotMatch(s, /hair|eyes/);
    assert.match(s, /white dress, bedroom/);
});

test('keeps scene hairstyles and clothing colors', () => {
    const s = stripCompanionLooks('hair in a messy bun, wet hair after the shower, black dress, red lipstick');
    assert.match(s, /hair in a messy bun/);
    assert.match(s, /wet hair/);
    assert.match(s, /black dress/);
    assert.match(s, /red lipstick/);
});

test('Nov 23 2026 selfie: no leftover "cascading past shoulders" or "expressive" fragments', () => {
    const s = stripCompanionLooks('A woman with long voluminous wavy hair cascading past shoulders, a radiant warm smile, and expressive dark brown eyes, wearing cozy sweater, rooftop lounge');
    assert.doesNotMatch(s, /cascading|shoulders|expressive|eyes|hair/);
    assert.match(s, /radiant warm smile/);
    assert.match(s, /cozy sweater, rooftop lounge/);
});
