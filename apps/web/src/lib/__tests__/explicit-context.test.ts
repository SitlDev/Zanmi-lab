/** Run: npx tsx --test src/lib/__tests__/explicit-context.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isExplicitContent } from '../explicit-context';

const u = (content: string) => ({ role: 'user', content });
const a = (content: string) => ({ role: 'assistant', content });

test('everyday phrases no longer mark the conversation explicit', () => {
    for (const m of [
        'Believe in me', 'Take me to the beach', 'Work has been so hard', "I'm finishing my master's degree",
        'back to the daily grind', 'my head is throbbing', "that's a little naughty haha", 'I am bound to forget',
        'show me your work', "can you show me what you're working on?",
    ]) assert.equal(isExplicitContent([u(m)]), false, m);
});

test('the companion\'s own everyday words do not flip routing', () => {
    assert.equal(isExplicitContent([a('Work was so hard today, take me somewhere fun'), u('haha where to?')]), false);
});

test('explicit user messages still count', () => {
    for (const m of ['ride me', "I'm so horny", 'send me a pic of your body in the shower', 'tie me up', 'show me your lingerie'])
        assert.equal(isExplicitContent([u(m)]), true, m);
});
