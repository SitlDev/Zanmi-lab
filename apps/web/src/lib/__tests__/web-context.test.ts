import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findSharedUrl, wantsLookup, isPrivateAddress, htmlToText } from '../web-context';

test('finds the shared link and trims trailing punctuation', () => {
    assert.equal(findSharedUrl('look at this https://example.com/a?b=1.'), 'https://example.com/a?b=1');
    assert.equal(findSharedUrl('no link here'), null);
});

test('lookup intent is explicit only', () => {
    assert.equal(wantsLookup('can you look up when the Lakers play next'), true);
    assert.equal(wantsLookup("what's the latest on the storm in Ventura"), true);
    assert.equal(wantsLookup('I love the way you look up at me'), false);
    assert.equal(wantsLookup('how was your day?'), false);
    assert.equal(wantsLookup('look it up https://x.com'), false); // the link path handles it
});

test('private and metadata addresses are blocked', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '::1', 'fd00::1', '::ffff:127.0.0.1', '100.100.1.1'])
        assert.equal(isPrivateAddress(ip), true, ip);
    for (const ip of ['8.8.8.8', '151.101.1.69', '2606:4700::1111'])
        assert.equal(isPrivateAddress(ip), false, ip);
});

test('html is reduced to text', () => {
    const r = htmlToText('<html><head><title> Hi </title><script>x()</script></head><body><p>Hello&nbsp;<b>world</b></p></body></html>');
    assert.equal(r.title, 'Hi');
    assert.equal(r.text, 'Hi Hello world');
});
