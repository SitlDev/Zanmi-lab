import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applySelfieFraming, resolveSelfieFraming, SELFIE_DEVICE_NEGATIVE, SELFIE_EMPTY_HANDS } from '../selfie-framing';

test('selfie framing attaches the selfie arm to her shoulder (no floating hand)', () => {
    const framing = resolveSelfieFraming('a selfie on the rooftop', 'send me a selfie');
    const p = applySelfieFraming('rooftop lounge, cozy sweater', framing);
    assert.match(p, /arm extended from her shoulder/);
    assert.doesNotMatch(p, /out of frame/);
    assert.ok(p.endsWith(SELFIE_EMPTY_HANDS));
});

test('selfie negatives block floating and extra hands', () => {
    assert.match(SELFIE_DEVICE_NEGATIVE, /floating hand/);
    assert.match(SELFIE_DEVICE_NEGATIVE, /extra arm/);
});
