/** Run: npx tsx --test src/lib/__tests__/conversation-memory.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planSummaryBatch, shouldLockChapter, composeConversationMemory, KEEP_RECENT, MIN_BATCH, MAX_BATCH } from '../conversation-memory-plan';

test('no batch while the conversation still fits the verbatim window', () => {
    assert.equal(planSummaryBatch(KEEP_RECENT, 0), null);
    assert.equal(planSummaryBatch(KEEP_RECENT + MIN_BATCH - 1, 0), null);
});

test('first batch starts at the oldest message once enough has left the window', () => {
    assert.deepEqual(planSummaryBatch(KEEP_RECENT + MIN_BATCH, 0), { from: 0, to: MIN_BATCH });
});

test('a long backlog is folded in capped batches, oldest first, without gaps', () => {
    const total = 500;
    let summarized = 0;
    let runs = 0;
    for (;;) {
        const b = planSummaryBatch(total, summarized);
        if (!b) break;
        assert.equal(b.from, summarized);
        assert.ok(b.to - b.from <= MAX_BATCH);
        summarized = b.to;
        runs++;
    }
    assert.ok(total - summarized < KEEP_RECENT + MIN_BATCH);
    assert.ok(runs >= Math.floor((total - KEEP_RECENT) / MAX_BATCH));
});

test('summarized count past the total never yields a batch', () => {
    assert.equal(planSummaryBatch(100, 500), null);
});

test('chapter locks at the chapter size', () => {
    assert.equal(shouldLockChapter(199), false);
    assert.equal(shouldLockChapter(200), true);
    assert.equal(shouldLockChapter(5, 5), true);
});

test('memory text puts the most recent layer first and skips empty layers', () => {
    const text = composeConversationMemory({ meta: 'Arc', lastChapter: 'Chapter', running: 'Recent' });
    assert.ok(text.indexOf('Recent') < text.indexOf('Chapter'));
    assert.ok(text.indexOf('Chapter') < text.indexOf('Arc'));
    assert.equal(composeConversationMemory({}), '');
    assert.equal(composeConversationMemory({ running: '  ' , meta: 'Arc' }), 'RELATIONSHIP SO FAR:\nArc');
});

test('a chapter identical to the arc is not repeated', () => {
    const text = composeConversationMemory({ meta: 'Same', lastChapter: 'Same' });
    assert.equal(text, 'RELATIONSHIP SO FAR:\nSame');
});
