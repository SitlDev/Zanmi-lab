import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearCompanionCaches, COMPANION_CACHE_KEYS } from '../companion-switch-client';

test('switching clears every companion-scoped cache and nothing else', () => {
    const store = new Map<string, string>([
        ['zanmi-chat-cache', 'x'], ['zanmi-companion-identity', 'x'], ['zanmi-onboarding-storage', 'x'],
        ['zanmi-theme', 'keep'], ['zanmi-lab-design', 'keep'],
    ]);
    clearCompanionCaches({ removeItem: (k: string) => { store.delete(k); } });
    assert.deepEqual([...store.keys()].sort(), ['zanmi-lab-design', 'zanmi-theme']);
    assert.equal(COMPANION_CACHE_KEYS.length, 3);
});

test('a blocked storage never throws', () => {
    assert.doesNotThrow(() => clearCompanionCaches({ removeItem: () => { throw new Error('blocked'); } }));
    assert.doesNotThrow(() => clearCompanionCaches(null));
});
