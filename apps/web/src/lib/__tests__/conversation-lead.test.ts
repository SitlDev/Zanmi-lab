import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectLeadMode, conversationLeadDirective } from '../conversation-lead';

test('short or filler replies make her lead', () => {
    assert.equal(detectLeadMode(['hey', 'lol', 'idk']), 'lead');
    assert.equal(detectLeadMode(['I had a long day at work and my boss was annoying', 'ok']), 'lead');
    assert.equal(detectLeadMode(['ok', 'cool']), 'lead');
});

test('shy statements make her lead even in a longer message', () => {
    assert.equal(detectLeadMode(["honestly I'm kinda shy and don't know what to say to you"]), 'lead');
    assert.equal(detectLeadMode(['you pick what we talk about']), 'lead');
});

test('a chatty user gets the light curiosity rule', () => {
    assert.equal(detectLeadMode(['went hiking today with my brother, the view was unreal', 'then we got tacos at this tiny place downtown']), 'curious');
    assert.equal(detectLeadMode([]), 'curious');
});

test('photo tags are ignored when counting words', () => {
    assert.equal(detectLeadMode(['[sent a photo of himself] what do you think of my new haircut, honestly?']), 'curious');
});

test('directives', () => {
    assert.match(conversationLeadDirective('lead', 'Ari'), /YOU LEAD/);
    assert.match(conversationLeadDirective('lead'), /ONE easy, concrete question/);
    assert.match(conversationLeadDirective('curious', 'Ari'), /curious about Ari/);
});
