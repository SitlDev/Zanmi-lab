import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeAwareness, describeGap, resolveUserTimezone, localDaysApart } from '../time-awareness';

const LA = 'America/Los_Angeles';
// Thu Oct 22 2026, 10:00 PM PT = Oct 23 05:00Z
const now = new Date('2026-10-23T05:00:00Z');
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600000);

test('timezone fallback order: saved, IP, client, UTC', () => {
    assert.equal(resolveUserTimezone('Europe/Paris', 'America/New_York'), 'Europe/Paris');
    assert.equal(resolveUserTimezone(null, 'Unknown', 'America/New_York'), 'America/New_York');
    assert.equal(resolveUserTimezone('Not/AZone', undefined), 'UTC');
});

test('gap in plain words', () => {
    assert.equal(describeGap(null, now, LA), null);
    assert.match(describeGap(hoursAgo(0.05), now, LA)!, /few minutes/);
    assert.match(describeGap(hoursAgo(13), now, LA)!, /earlier this morning/); // 9 AM PT
    assert.match(describeGap(hoursAgo(25), now, LA)!, /last night/); // Wed 9 PM
    assert.match(describeGap(hoursAgo(72), now, LA)!, /3 days/);
    assert.match(describeGap(hoursAgo(24 * 9), now, LA)!, /over a week/);
});

test('local calendar days respect the timezone', () => {
    // 11:30 PM PT vs 12:30 AM PT next day
    assert.equal(localDaysApart(new Date('2026-10-22T06:30:00Z'), new Date('2026-10-22T07:30:00Z'), LA), 1);
});

test('block has local now, weekday, time of day and guidance', () => {
    const ta = buildTimeAwareness({ now, userTimezone: LA, lastUserMessageAt: hoursAgo(72), userName: 'Ari' });
    assert.match(ta.block, /Thursday, October 22, 2026, 10:00 PM \(night, America\/Los_Angeles\)/);
    assert.match(ta.block, /3 days since you last talked/);
    assert.ok(ta.isFirstReplyAfterGap);
    assert.match(ta.block, /acknowledge it once/);
    assert.match(ta.block, /Never guilt-trip Ari/);
    assert.match(ta.block, /never invent what Ari was doing/);
});

test('no gap mention under 6 hours', () => {
    const ta = buildTimeAwareness({ now, userTimezone: LA, lastUserMessageAt: hoursAgo(2), userName: 'Ari' });
    assert.equal(ta.isFirstReplyAfterGap, false);
    assert.match(ta.block, /Do not bring up how long/);
});
