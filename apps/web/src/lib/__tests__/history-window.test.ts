/** Run: npx tsx --test src/lib/__tests__/history-window.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeOlderHistory, historyLimitForBudget, LONG_HISTORY_LIMIT, SHORT_HISTORY_LIMIT } from '../history-window';

const msgs = (n: number, from = 0) => Array.from({ length: n }, (_, i) => ({ role: (from + i) % 2 === 0 ? 'user' : 'assistant', content: `message ${from + i}` }));

test('window size follows the prompt budget', () => {
    assert.equal(historyLimitForBudget(32000), LONG_HISTORY_LIMIT);
    assert.equal(historyLimitForBudget(16000), LONG_HISTORY_LIMIT);
    assert.equal(historyLimitForBudget(12000), SHORT_HISTORY_LIMIT);
    assert.equal(historyLimitForBudget(6000), SHORT_HISTORY_LIMIT);
});

test('older database messages are prepended in order, up to the limit', () => {
    const db = msgs(120);             // messages 0..119, oldest first
    const client = msgs(30, 89);      // client holds 89..118 (119 is the current turn)
    const out = mergeOlderHistory(db, client, { max: 80 });
    assert.equal(out.length, 80);
    assert.equal(out[0].content, 'message 39');
    assert.equal(out[49].content, 'message 88');
    assert.equal(out[50].content, 'message 89');
});

test("the user's name prefix added by the browser still matches", () => {
    const db = [{ role: 'user', content: 'hi there' }, { role: 'assistant', content: 'hey you' }, { role: 'user', content: 'how was work' }, { role: 'assistant', content: 'long day' }];
    const client = [{ role: 'user', content: 'Ari: how was work' }, { role: 'assistant', content: 'long day' }];
    const out = mergeOlderHistory(db, client, { max: 10, userPrefix: 'Ari: ' });
    assert.deepEqual(out.map(m => m.content), ['hi there', 'hey you', 'Ari: how was work', 'long day']);
});

test('no match, nothing to add, or empty inputs leave the client history unchanged', () => {
    const client = msgs(4, 500);
    assert.equal(mergeOlderHistory(msgs(100), client, { max: 80 }), client);
    assert.equal(mergeOlderHistory(msgs(100), msgs(80), { max: 80 }).length, 80);
    assert.deepEqual(mergeOlderHistory([], client, { max: 80 }), client);
    assert.deepEqual(mergeOlderHistory(msgs(10), [], { max: 80 }), []);
});

test('a repeated short line does not anchor on its earlier copy', () => {
    const db = [
        { role: 'user', content: 'ok' }, { role: 'assistant', content: 'first reply' },
        { role: 'user', content: 'older' }, { role: 'assistant', content: 'older reply' },
        { role: 'user', content: 'ok' }, { role: 'assistant', content: 'second reply' },
    ];
    const client = [{ role: 'user', content: 'ok' }, { role: 'assistant', content: 'second reply' }];
    const out = mergeOlderHistory(db, client, { max: 10 });
    assert.deepEqual(out.map(m => m.content), ['ok', 'first reply', 'older', 'older reply', 'ok', 'second reply']);
});
