import { test } from 'node:test';
import assert from 'node:assert/strict';
import { voiceFingerprint, buildVoiceDescription, cleanVoiceNote, isPresetVoiceId, previewLine } from '../companion-voice';
import { REGIONAL_VOICES } from '../../utils/voiceLocations';

const base = { age: 32, gender: 'f' as const, residence: 'Miami, USA', temperament: 'playful', style: 'intimate' };

test('fingerprint ignores name edits and casing, changes with voice inputs', () => {
    assert.equal(voiceFingerprint(base), voiceFingerprint({ ...base, residence: ' miami, usa ' }));
    assert.equal(voiceFingerprint(base), voiceFingerprint({ ...base, note: 'husky' }));
    assert.notEqual(voiceFingerprint(base), voiceFingerprint({ ...base, age: 45 }));
    assert.notEqual(voiceFingerprint(base), voiceFingerprint({ ...base, residence: 'London, UK' }));
    assert.notEqual(voiceFingerprint(base), voiceFingerprint({ ...base, gender: 'm' }));
});

test('description includes the user note, cleaned and capped', () => {
    const d = buildVoiceDescription({ ...base, note: 'soft & breathy <script>' }, { accent: 'Southern', descriptors: ['warm'] });
    assert.match(d, /32-year-old woman living in Miami/);
    assert.match(d, /Voice: soft breathy script/);
    assert.ok(d.length <= 1000);
    assert.equal(cleanVoiceNote('x'.repeat(500)).length, 160);
});

test('stock voices are recognised so they are never deleted', () => {
    assert.ok(isPresetVoiceId(REGIONAL_VOICES['british']['f']));
    assert.ok(isPresetVoiceId('custom123', ['custom123']));
    assert.ok(!isPresetVoiceId('designedVoiceXYZ'));
});

test('preview line meets the 100-character minimum', () => {
    assert.ok(previewLine('Ana').length >= 100);
    assert.ok(previewLine('').length >= 100);
});
