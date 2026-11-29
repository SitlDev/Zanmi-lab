/** Run: npx tsx --test src/lib/__tests__/message-id.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isUuid, resolvePersistedMessageId, waitForPersistedMessageId } from '../message-id';

const UUID = '3c0e8f1a-2b4d-4e6f-8a90-b1c2d3e4f567';

test('isUuid accepts standard hyphenated UUIDs', () => {
    assert.equal(isUuid(UUID), true);
    assert.equal(isUuid(UUID.toUpperCase()), true);
    assert.equal(isUuid('00000000-0000-0000-0000-000000000000'), true);
});

test('isUuid rejects temporary Date.now ids and other non-uuids', () => {
    assert.equal(isUuid('1795658760931'), false);
    assert.equal(isUuid('123'), false);
    assert.equal(isUuid(''), false);
    assert.equal(isUuid('3c0e8f1a2b4d4e6f8a90b1c2d3e4f567'), false); // no dashes
    assert.equal(isUuid('not-a-uuid'), false);
    assert.equal(isUuid('3c0e8f1a-2b4d-4e6f-8a90-b1c2d3e4f56'), false); // too short
    assert.equal(isUuid(undefined), false);
    assert.equal(isUuid(null), false);
    assert.equal(isUuid(1795658760931), false);
});

test('resolvePersistedMessageId uses the message id when it is already a UUID', () => {
    assert.equal(resolvePersistedMessageId(UUID, 'ignored'), UUID);
    assert.equal(resolvePersistedMessageId(UUID), UUID);
});

test('resolvePersistedMessageId maps a temp id to metadata.dbId when that is a UUID', () => {
    assert.equal(resolvePersistedMessageId('1795658760931', UUID), UUID);
});

test('resolvePersistedMessageId returns null when nothing has been saved yet', () => {
    assert.equal(resolvePersistedMessageId('1795658760931'), null);
    assert.equal(resolvePersistedMessageId('1795658760931', '1795658760931'), null);
    assert.equal(resolvePersistedMessageId('', undefined), null);
});

test('waitForPersistedMessageId returns immediately when the id is already persisted', async () => {
    let calls = 0;
    const result = await waitForPersistedMessageId(UUID, () => {
        calls += 1;
        return undefined;
    }, { attempts: 5, intervalMs: 5 });
    assert.equal(result, UUID);
    assert.equal(calls, 1);
});

test('waitForPersistedMessageId maps a temp id once dbId appears', async () => {
    let tick = 0;
    const result = await waitForPersistedMessageId('1795658760931', () => {
        tick += 1;
        return tick >= 3 ? UUID : undefined;
    }, { attempts: 6, intervalMs: 5 });
    assert.equal(result, UUID);
    assert.ok(tick >= 3);
});

test('waitForPersistedMessageId returns null if the message is never saved', async () => {
    const result = await waitForPersistedMessageId('1795658760931', () => undefined, {
        attempts: 3,
        intervalMs: 5,
    });
    assert.equal(result, null);
});
