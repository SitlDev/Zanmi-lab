/** Run: npx tsx --test src/lib/__tests__/memory-facts-plan.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    normalizeFactOps, identitySubject, cosine, keywordOverlap, selectFactsForTurn, factsToRetireForCap, selfFactsToRetire,
    discoveryRowToFact, formatFactLines, type StoredFact,
} from '../memory-facts-plan';

const now = Date.parse('2026-12-07T12:00:00Z');
const fact = (id: string, over: Partial<StoredFact> = {}): StoredFact => ({
    id, scope: 'relationship', kind: 'other', subject: '', fact: `fact ${id}`, importance: 3, last_seen: '2026-12-01T00:00:00Z', ...over,
});

test('only name, job and city can be shared across companions', () => {
    const ops = normalizeFactOps({ ops: [
        { op: 'add', scope: 'user', kind: 'identity', subject: 'job', fact: 'Ari works as a nurse.', importance: 4 },
        { op: 'add', scope: 'user', kind: 'person', subject: 'sister', fact: "Ari's sister is Maya.", importance: 4 },
        { op: 'add', scope: 'user', kind: 'identity', subject: 'city', fact: 'Ari lives in Oakland.', sensitive: true },
    ] }, 0);
    assert.equal(ops.length, 3);
    assert.deepEqual(ops.map(o => (o as any).scope), ['user', 'relationship', 'relationship']);
    assert.equal((ops[0] as any).subject, 'occupation');
    assert.equal((ops[2] as any).kind, 'sensitive');
});

test('malformed or out-of-range ops are dropped', () => {
    const ops = normalizeFactOps({ ops: [
        { op: 'update', ref: 9, fact: 'x is now y' },
        { op: 'retire', ref: 0 },
        { op: 'add', fact: 'no' },
        { op: 'seen', ref: 2 },
        { op: 'delete', ref: 1 },
        { op: 'add', kind: 'weird', fact: 'Ari likes jazz.', importance: 99 },
    ] }, 2);
    assert.deepEqual(ops, [
        { op: 'seen', ref: 2 },
        { op: 'add', scope: 'relationship', kind: 'other', subject: '', fact: 'Ari likes jazz.', importance: 5 },
    ]);
    assert.deepEqual(normalizeFactOps(null, 3), []);
});

test('identity subjects', () => {
    assert.equal(identitySubject('name'), 'name');
    assert.equal(identitySubject("dog's name"), null);
    assert.equal(identitySubject('works as'), 'occupation');
    assert.equal(identitySubject('lives in'), 'location');
    assert.equal(identitySubject('favorite food'), null);
});

test('cosine and keyword overlap', () => {
    assert.equal(cosine([1, 0], [1, 0]), 1);
    assert.equal(cosine([1, 0], [0, 1]), 0);
    assert.equal(cosine([1], [1, 2]), 0);
    assert.ok(keywordOverlap("how's your sister Maya doing", "Ari's sister is called Maya.") > 0.5);
    assert.equal(keywordOverlap('the and you', 'anything'), 0);
});

test('core facts are always included; the rest are ranked by relevance', () => {
    const facts = [
        fact('job', { scope: 'user', kind: 'identity', importance: 4 }),
        fact('boundary', { kind: 'boundary', importance: 3 }),
        fact('jazz', { importance: 2 }),
        fact('soccer', { importance: 2 }),
        fact('trip', { importance: 4 }),
    ];
    const sim = new Map([['jazz', 0.8], ['soccer', 0.01], ['trip', 0.0]]);
    const sel = selectFactsForTurn(facts, sim, { now });
    assert.deepEqual(sel.core.map(f => f.id), ['job', 'boundary']);
    assert.deepEqual(sel.relevant.map(f => f.id), ['jazz', 'trip']); // soccer is unrelated and minor
});

test('cap counts and retires only companion facts: least important, longest unseen first', () => {
    const active = [
        fact('a', { importance: 5 }),
        fact('b', { importance: 1, last_seen: '2026-01-01T00:00:00Z' }),
        fact('c', { importance: 1, last_seen: '2026-12-06T00:00:00Z' }),
        fact('d', { scope: 'user', importance: 1 }),
        fact('s', { kind: 'companion_self', importance: 1 }),
    ];
    assert.deepEqual(factsToRetireForCap(active, 3, 1, now), ['b']);
    assert.deepEqual(factsToRetireForCap(active, 2, 1, now), ['b', 'c']);
    assert.deepEqual(factsToRetireForCap(active, 10, 1, now), []);
});

test("the companion's own statements are kept separately and capped on their own", () => {
    const self = (id: string, last: string) => fact(id, { kind: 'companion_self', last_seen: last });
    const facts = [
        fact('job', { scope: 'user', kind: 'identity', importance: 4 }),
        self('mural', '2026-12-06T00:00:00Z'),
        self('old', '2026-06-01T00:00:00Z'),
        self('zine', '2026-11-01T00:00:00Z'),
    ];
    const sel = selectFactsForTurn(facts, new Map([['zine', 0.9]]), { now });
    assert.deepEqual(sel.self.map(f => f.id), ['zine', 'mural', 'old']); // the matching one first, then newest
    assert.ok(!sel.relevant.some(f => f.kind === 'companion_self'));
    assert.deepEqual(selfFactsToRetire(facts, 1, 3, now), ['old']);
    assert.deepEqual(selfFactsToRetire(facts, 0, 3, now), []);
});

test('companion self facts are never shared or marked sensitive', () => {
    const [op] = normalizeFactOps({ ops: [{ op: 'add', scope: 'user', kind: 'companion_self', subject: 'job', fact: 'Maya works at a bakery.', sensitive: true }] }, 0) as any[];
    assert.equal(op.scope, 'relationship');
    assert.equal(op.kind, 'companion_self');
});

test('discovery backfill skips market research and shares only job and city', () => {
    assert.equal(discoveryRowToFact({ question: 'Brand Affinities', answer: 'Nike' }), null);
    assert.equal(discoveryRowToFact({ question: 'Primary Emotional & Relationship Need', answer: 'x' }), null);
    assert.deepEqual(discoveryRowToFact({ question: 'User Occupation', answer: 'nurse' }), { scope: 'user', kind: 'identity', subject: 'occupation', fact: 'Occupation: nurse', importance: 4 });
    assert.equal(discoveryRowToFact({ question: 'Pet', answer: 'a cat named Mo' })?.scope, 'relationship');
    assert.equal(discoveryRowToFact({ question: '', answer: 'x' }), null);
});

test('core facts are listed last so prompt trimming drops extras first', () => {
    assert.deepEqual(formatFactLines({ core: [fact('c')], relevant: [fact('r')] }), ['- fact r', '- fact c']);
});
