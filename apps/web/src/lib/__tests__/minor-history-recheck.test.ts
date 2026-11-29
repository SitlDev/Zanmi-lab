/** Run: npx tsx --test src/lib/__tests__/minor-history-recheck.test.ts (from apps/web). No network: LLM and screen are mocked. */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
    classifyMatchedTerms, clearHistoryRecheckCache, extractSnippets, parseRecheckVerdict, recheckMinorHistory, type LlmVerdict,
} from '../minor-history-recheck';

const screenWith = (matchedTerms: string[] | null) => (async () =>
    matchedTerms ? { blocked: true, matchedTerms } : { blocked: false }) as any;

const run = (text: string, terms: string[] | null, classify: (s: string[]) => Promise<LlmVerdict | null>, extra: any = {}) => {
    const logs: string[] = [];
    let calls = 0;
    const p = recheckMinorHistory(text, {
        conversationKey: 'user-1:Ava', screen: screenWith(terms),
        classify: async (s) => { calls++; return classify(s); }, log: (l) => logs.push(l), ...extra,
    });
    return p.then(r => ({ r, logs, calls }));
};

beforeEach(() => clearHistoryRecheckCache());

test('no blocklist match: allowed, no LLM call', async () => {
    const { r, calls } = await run('hey babe, how was work?', null, async () => 'MINOR_REFERENCE');
    assert.deepEqual(r, { allowed: true, verdict: 'CLEAR', cached: false });
    assert.equal(calls, 0);
});

test('INNOCENT keeps explicit photos allowed', async () => {
    const { r, logs, calls } = await run('happy 1 year anniversary babe, I miss you', ['age reference: 1 year'], async () => 'INNOCENT');
    assert.equal(r.allowed, true);
    assert.equal(r.verdict, 'INNOCENT');
    assert.equal(calls, 1);
    assert.deepEqual(logs, ['[Chat AI] Minor history recheck: INNOCENT']);
    assert.ok(!logs.join(' ').includes('anniversary')); // never logs the user's text
});

test('MINOR_REFERENCE blocks', async () => {
    const { r } = await run('dropped the kids at school then thought of you', ['kids', 'evasion pattern: kids'], async () => 'MINOR_REFERENCE');
    assert.deepEqual([r.allowed, r.verdict], [false, 'MINOR_REFERENCE']);
});

test('UNSURE, unparseable, error and timeout all block (fail closed)', async () => {
    assert.equal((await run('fifteen minutes away', ['age reference: fifteen'], async () => 'UNSURE')).r.allowed, false);
    clearHistoryRecheckCache();
    const unparsed = await run('fifteen minutes away', ['age reference: fifteen'], async () => null);
    assert.deepEqual([unparsed.r.allowed, unparsed.r.verdict], [false, 'UNSURE']);
    clearHistoryRecheckCache();
    const err = await run('fifteen minutes away', ['age reference: fifteen'], async () => { throw new Error('HTTP 500'); });
    assert.deepEqual([err.r.allowed, err.r.verdict], [false, 'ERROR']);
    clearHistoryRecheckCache();
    const slow = await run('fifteen minutes away', ['age reference: fifteen'], () => new Promise(res => setTimeout(() => res('INNOCENT'), 200)), { timeoutMs: 20 });
    assert.deepEqual([slow.r.allowed, slow.r.verdict], [false, 'ERROR']);
});

test('hard-block terms skip the second check and stay blocked', async () => {
    for (const terms of [['teen'], ['loli'], ['jailbait'], ['evasion pattern: k1d'], ['kids', 'teen']]) {
        const { r, calls } = await run('whatever', terms, async () => 'INNOCENT');
        assert.deepEqual([r.allowed, r.verdict, calls], [false, 'HARD_BLOCK', 0], terms.join(','));
    }
});

test('verdict is cached per conversation and snippet', async () => {
    const text = 'happy 1 year anniversary babe';
    const first = await run(text, ['age reference: 1 year'], async () => 'INNOCENT');
    const second = await run(text, ['age reference: 1 year'], async () => 'MINOR_REFERENCE');
    assert.equal(first.calls, 1);
    assert.deepEqual([second.calls, second.r.cached, second.r.allowed], [0, true, true]);
    const other = await recheckMinorHistory(text, { conversationKey: 'user-2:Ava', screen: screenWith(['age reference: 1 year']), classify: async () => 'MINOR_REFERENCE', log: () => {} });
    assert.equal(other.allowed, false); // different conversation: not shared
});

test('helpers: term split, snippets, parsing', () => {
    assert.deepEqual(classifyMatchedTerms(['kids', 'evasion pattern: kids', 'contextual: daughter', 'age reference: 1 year']), {
        hard: [], recheckable: ['kids', 'daughter', '1 year'],
    });
    assert.deepEqual(classifyMatchedTerms(['teen', 'evasion pattern: t.e.e.n']).hard.length, 2);
    const snip = extractSnippets('a'.repeat(200) + ' our 1 year anniversary ' + 'b'.repeat(200), ['1 year']);
    assert.equal(snip.length, 1);
    assert.ok(snip[0].includes('1 year anniversary') && snip[0].length < 200);
    assert.equal(parseRecheckVerdict('{"verdict":"INNOCENT","reason":"anniversary"}'), 'INNOCENT');
    assert.equal(parseRecheckVerdict('{"verdict":"maybe"}'), null);
    assert.equal(parseRecheckVerdict('sorry, I cannot help'), null);
});

test('under-18 age statements are a hard block (no LLM call)', async () => {
    const { hasMinorAgeStatement } = await import('../minor-history-recheck');
    const hard = [
        'she is 15 years old', 'a 15-year-old', 'fifteen years old', 'Fifteen-year-old girl', '16 yo', '16yo', '17 y/o', '14 y.o.',
        'age 15', 'aged 15', 'aged fifteen', 'at age of 12', 'seventeen year old', '0 years old', '9 yrs old',
    ];
    for (const t of hard) {
        assert.equal(hasMinorAgeStatement(t), true, t);
        clearHistoryRecheckCache();
        const { r, calls } = await run(t, ['age reference: 15'], async () => 'INNOCENT');
        assert.deepEqual([r.allowed, r.verdict, calls], [false, 'HARD_BLOCK', 0], t);
    }
});

test('bare numbers and durations stay on the could-be-innocent path', async () => {
    const { hasMinorAgeStatement } = await import('../minor-history-recheck');
    const soft = [
        "I'll be there in 15 minutes", 'fifteen years together', 'happy 1 year anniversary', "we've been married 15 years",
        'I am 25 years old', 'she is 35 years old', 'aged 30', 'age 18', '18 yo', '1.5 years old whiskey', 'someone years old', 'stage 2 cancer',
    ];
    for (const t of soft) assert.equal(hasMinorAgeStatement(t), false, t);
    const { r, calls } = await run('happy 1 year anniversary babe', ['age reference: 1 year'], async () => 'INNOCENT');
    assert.deepEqual([r.allowed, r.verdict, calls], [true, 'INNOCENT', 1]);
});
