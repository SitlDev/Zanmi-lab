import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeReport, isReportReason } from '../message-reports';

test('valid report is cleaned and capped', () => {
    const r = normalizeReport({ reason: 'sexual', note: '  way   too much  ', content: 'x'.repeat(5000), messageId: '7f1c2b8e-1111-2222-3333-444455556666' });
    assert.equal(r?.reason, 'sexual');
    assert.equal(r?.note, 'way too much');
    assert.equal(r?.content.length, 4000);
    assert.equal(r?.messageId, '7f1c2b8e-1111-2222-3333-444455556666');
});

test('unknown reasons, empty content and odd ids are rejected or dropped', () => {
    assert.equal(normalizeReport({ reason: 'spam', content: 'hi' }), null);
    assert.equal(normalizeReport({ reason: 'other', content: '   ' }), null);
    assert.equal(normalizeReport({ reason: 'other', content: 'hi', messageId: "1'; DROP TABLE" })?.messageId, null);
    assert.equal(normalizeReport({ reason: 'other', content: '', imageUrl: 'https://cdn/x.png' })?.content, '(photo)');
    assert.equal(normalizeReport({ reason: 'other', content: 'a', imageUrl: 'javascript:alert(1)' })?.imageUrl, null);
    assert.equal(isReportReason('self_harm'), true);
});
