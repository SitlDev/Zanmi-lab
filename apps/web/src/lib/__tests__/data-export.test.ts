import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildExportJson, buildReadableReport, readableMessageText, portableProfile, buildReadme } from '../data-export';

const input = () => ({
    exportedAt: new Date('2026-11-21T20:00:00Z'),
    user: { id: 'u1', email: 'a@b.com', name: 'Ari', plan_id: 'soulmate', created_at: '2026-01-01', metadata: { selfie_image: 'data:image/jpeg;base64,AAAA', avatar_url: 'https://x/y.png', likes: 'hiking' } },
    userSettings: null,
    companions: [{ id: 'p1', name: 'Maya', age: 30, residence: 'Miami', voice_id: 'secret', locked_appearance: 'x' }, { id: 'p2', name: 'Leo', age: 34 }],
    relationshipStates: [{ partner_id: 'p1', metadata: {} }],
    memories: [{ partner_id: 'p1', question: 'Favorite food', answer: 'tacos' }, { partner_id: null, question: 'Dog', answer: 'Rex' }],
    lore: [], letters: [{ partner_id: 'p2', subject: 'Hi', content: 'Miss <you>', sender: 'Leo' }],
    messages: [
        { id: 1, partner_id: 'p1', role: 'user', content: 'send a pic', created_at: '2026-11-20T10:00:00Z' },
        { id: 2, partner_id: 'p1', role: 'assistant', content: 'Here you go [IMAGE: (24 year old woman:1.5), cozy bedroom, white sheets | explicit=true]', metadata: { imageUrl: 'https://fal/x.jpg', imagePrompt: 'secret prompt' }, created_at: '2026-11-20T10:01:00Z' },
        { id: 3, partner_id: 'p2', role: 'assistant', content: 'hey', created_at: '2026-11-21T10:00:00Z' },
    ],
    incompleteSections: [],
});

test('every companion is exported with its own data', () => {
    const j = buildExportJson(input());
    assert.equal(j.companions.length, 2);
    assert.equal(j.companions[0].conversation.length, 2);
    assert.equal(j.companions[1].letters.length, 1);
    assert.equal(j.not_linked_to_a_companion.memories.length, 1);
    assert.equal(j.companions[0].profile.voice_id, undefined);
});

test('photos become descriptions; no files, URLs or internal prompts', () => {
    const j = buildExportJson(input());
    const msg = j.companions[0].conversation[1];
    assert.match(msg.text, /\[Photo: cozy bedroom, white sheets\]/);
    assert.doesNotMatch(JSON.stringify(j), /fal\/x\.jpg|secret prompt|explicit=true|:1\.5|base64/);
    assert.equal(j.account.profile.selfie_image, 'image not included');
    assert.equal(j.account.profile.avatar_url, 'file not included');
    assert.equal(j.account.profile.likes, 'hiking');
    assert.match(j.media_retention, /6 months/);
});

test('readable report escapes HTML and lists companions and retention', () => {
    const html = buildReadableReport(input());
    assert.match(html, /<h2>Maya<\/h2>/);
    assert.match(html, /<h2>Leo<\/h2>/);
    assert.match(html, /Miss &lt;you&gt;/);
    assert.match(html, /6 months/);
    assert.match(html, /tacos/);
    assert.match(buildReadme(input()), /zanmi-data\.json/);
});

test('readableMessageText handles video and metadata-only photos', () => {
    assert.equal(readableMessageText('look [VIDEO]'), 'look [Video]');
    assert.equal(readableMessageText('hi', { imageUrl: 'x', imageDescription: 'at the beach' }), 'hi\n[Photo: at the beach]');
    assert.equal(portableProfile(null), null);
});

test('remembered facts are exported per companion, shared ones on the account', () => {
    const j = buildExportJson({
        ...input(),
        facts: [
            { partner_id: null, scope: 'user', kind: 'identity', fact: 'Ari works as a nurse.', importance: 4, first_seen: '2026-12-01', last_seen: '2026-12-02', retired_at: null, embedding: [0.1] },
            { partner_id: 'p1', scope: 'relationship', kind: 'person', fact: "Ari's sister is Maya.", importance: 4, first_seen: '2026-12-01', last_seen: '2026-12-01', retired_at: '2026-12-03' },
        ],
    });
    assert.deepEqual(j.account.remembered_by_all_companions.map((f: any) => f.fact), ['Ari works as a nurse.']);
    assert.equal(j.companions[0].remembered_facts[0].status, 'no longer current');
    assert.equal(j.companions[1].remembered_facts.length, 0);
    assert.equal(j.account.remembered_by_all_companions[0].embedding, undefined);
});
