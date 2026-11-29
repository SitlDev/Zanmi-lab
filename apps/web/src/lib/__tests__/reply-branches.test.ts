import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canBranch, tailText, captureLive, branchPosition, lastUserIndex } from '../reply-branches';

const u = (c: string) => ({ role: 'user', content: c });
const a = (c: string, metadata: any = {}) => ({ role: 'assistant', content: c, metadata });

test('only a finished text-only reply after the last user message can be rerolled', () => {
    assert.equal(canBranch([u('hi'), a('hey'), a('how are you?')]), true);
    assert.equal(canBranch([u('hi')]), false);
    assert.equal(canBranch([a('greeting')]), false);
    assert.equal(canBranch([u('pic?'), a('here', { imageUrl: 'x' })]), false);
    assert.equal(canBranch([u('pic?'), a('one sec', { isGeneratingImage: true })]), false);
});

test('tail text joins multi-part replies', () => {
    assert.equal(tailText([u('a'), a('one'), u('b'), a('two'), a('three')]), 'two\n\nthree');
    assert.equal(lastUserIndex([u('a'), a('x'), u('b')]), 2);
});

test('versions accumulate and the live reply is the extra slot', () => {
    let b = captureLive(undefined, 'first');
    b.active = b.versions.length; // reroll → new live reply pending
    assert.deepEqual(branchPosition(b), { index: 1, total: 2 });
    b = captureLive(b, 'second'); // user goes back to v1: live "second" is captured
    b.active = 0;
    assert.deepEqual(b.versions, ['first', 'second']);
    assert.deepEqual(branchPosition(b), { index: 0, total: 2 });
    b = captureLive(b, 'first (unchanged)'); // capturing while on v1 overwrites slot 0
    assert.deepEqual(b.versions, ['first (unchanged)', 'second']);
});
