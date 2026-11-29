/** Run: npx tsx --test src/lib/__tests__/chat-history.test.ts (from apps/web) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deloopHistory, loopBreakerDirective, stripMoodTags } from '../chat-history';

type M = { role: 'user' | 'assistant'; content: string };
const stuck: M[] = [
    { role: 'user', content: 'hey babe' },
    { role: 'assistant', content: '[happy] Here you go, my love. [IMAGE: bedroom, linen sheets]' },
    { role: 'user', content: 'how was work?' },
    { role: 'assistant', content: '[happy] Here you go, my love.' },
    { role: 'user', content: 'tell me something sweet' },
    { role: 'assistant', content: '[happy] Here you go, my love.' },
    { role: 'user', content: 'what are you doing tonight' },
];

test('mood tags stripped, system tags kept', () => {
    assert.equal(stripMoodTags('[happy] Hi [IMAGE: x]'), 'Hi [IMAGE: x]');
    assert.equal(stripMoodTags('[soft smile] Hi'), 'Hi');
});

test('duplicate stock replies are dropped and roles still alternate', () => {
    const out = deloopHistory(stuck);
    const stock = out.filter(m => m.role === 'assistant' && /here you go/i.test(m.content));
    assert.equal(stock.length, 1); // all copies collapse to the most recent one
    for (let i = 1; i < out.length; i++) assert.notEqual(out[i].role, out[i - 1].role);
    assert.ok(out.every(m => !m.content.includes('[happy]')));
    assert.ok(out.every(m => !m.content.includes('[IMAGE')));
});

test('loop breaker fires only when stuck', () => {
    assert.match(loopBreakerDirective(stuck), /here you go my/);
    assert.equal(loopBreakerDirective([
        { role: 'assistant', content: 'Morning! I slept great.' },
        { role: 'user', content: 'nice' },
        { role: 'assistant', content: 'Work was long but fine.' },
    ]), '');
});

test('markdown links are not treated as mood tags', () => {
    assert.equal(stripMoodTags('tap [here](/checkout) babe'), 'tap [here](/checkout) babe');
});
