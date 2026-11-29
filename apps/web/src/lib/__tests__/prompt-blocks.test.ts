/** Run: npx tsx --test src/lib/__tests__/prompt-blocks.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assemblePromptBlocks, DEFAULT_PROMPT_BLOCKS, fillPlaceholders, selectPromptBlockKeys } from '../prompt-blocks-defaults';

const base = { isVisualIntent: false, isEmailOrDocumentReq: false, isAdmin: false, userMessage: 'how was your day?' };

test('plain chat gets only the short rules', () => {
    assert.deepEqual(selectPromptBlockKeys(base), ['dialogue_rules', 'photo_tag_hint']);
});

test('photo turn gets the full photo rules and scene menu', () => {
    const keys = selectPromptBlockKeys({ ...base, isVisualIntent: true, userMessage: 'send me a pic' });
    assert.ok(keys.includes('photo_rules') && keys.includes('scene_catalog'));
    assert.ok(!keys.includes('photo_tag_hint'));
});

test('email/PDF and admin tools only when asked', () => {
    assert.ok(selectPromptBlockKeys({ ...base, isEmailOrDocumentReq: true }).includes('email_pdf'));
    assert.ok(!selectPromptBlockKeys({ ...base, isAdmin: true }).includes('admin_tools'));
    assert.ok(selectPromptBlockKeys({ ...base, isAdmin: true, userMessage: 'I am giving you a new capability' }).includes('admin_tools'));
    assert.ok(!selectPromptBlockKeys({ ...base, userMessage: 'add a feature' }).includes('admin_tools'));
});

test('overrides from Postgres win over defaults', () => {
    const text = assemblePromptBlocks(['dialogue_rules', 'photo_tag_hint'], { photo_tag_hint: 'CUSTOM' });
    assert.ok(text.startsWith(DEFAULT_PROMPT_BLOCKS.dialogue_rules.trim()));
    assert.ok(text.endsWith('CUSTOM'));
});

test('placeholders fill in', () => {
    assert.equal(fillPlaceholders('Scene: {{scene}}.', { scene: 'cafe' }), 'Scene: cafe.');
    assert.equal(fillPlaceholders('{{ missing }}x'), 'x');
    assert.ok(fillPlaceholders(DEFAULT_PROMPT_BLOCKS.video_motion, { scene: 'beach walk' }).includes('Scene: beach walk.'));
});

test('photo rules keep the original wording', () => {
    assert.match(DEFAULT_PROMPT_BLOCKS.photo_rules, /SILENT IMAGE TAG & 100% SCENE MATCHING/);
    assert.match(DEFAULT_PROMPT_BLOCKS.scene_catalog, /NON-SELF PORTRAIT PREFIX ROUTING/);
    assert.match(DEFAULT_PROMPT_BLOCKS.admin_tools, /PROJECT FEATURE CREATION/);
});
