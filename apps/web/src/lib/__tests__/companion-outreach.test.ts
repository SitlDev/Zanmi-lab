import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decideOutreach, formatOutreachSummary, isSafeOutreachText, isWithinSendingHours, nextOutreachState, outreachReasonKey, shouldEmail, summarizeOutreachRun } from '../companion-outreach';

const now = new Date('2026-10-23T19:00:00Z');
const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000);
const base = { now, localHour: 14, outreachEnabled: true, isPlus: false };

test('quiet hours: only 10:00–20:59 local', () => {
    assert.equal(isWithinSendingHours(9), false);
    assert.equal(isWithinSendingHours(10), true);
    assert.equal(isWithinSendingHours(20), true);
    assert.equal(isWithinSendingHours(21), false);
    assert.deepEqual(decideOutreach({ ...base, localHour: 22, lastUserMessageAt: daysAgo(3.2) }), { send: false, reason: 'quiet hours' });
});

test('free users: no day-1, yes day-3 and day-7', () => {
    assert.equal(decideOutreach({ ...base, lastUserMessageAt: daysAgo(1.5) }).send, false);
    const d3 = decideOutreach({ ...base, lastUserMessageAt: daysAgo(3.2) });
    assert.ok(d3.send && d3.stage === 3);
    const d7 = decideOutreach({ ...base, lastUserMessageAt: daysAgo(7.5) });
    assert.ok(d7.send && d7.stage === 7);
});

test('Zanmi+: day-1 too', () => {
    const d1 = decideOutreach({ ...base, isPlus: true, lastUserMessageAt: daysAgo(1.2) });
    assert.ok(d1.send && d1.stage === 1);
});

test('one per stage, stop after 7 until user returns', () => {
    const last = daysAgo(3.2);
    const state = nextOutreachState(null, last.toISOString(), 3);
    assert.equal(decideOutreach({ ...base, lastUserMessageAt: last, state }).send, false);
    const last7 = daysAgo(12);
    const s7 = nextOutreachState(state, last7.toISOString(), 7);
    assert.deepEqual(decideOutreach({ ...base, lastUserMessageAt: last7, state: s7 }), { send: false, reason: 'all stages sent; waiting for user' });
    // user wrote again → new anchor resets stages
    const fresh = daysAgo(3.1);
    const again = decideOutreach({ ...base, lastUserMessageAt: fresh, state: s7 });
    assert.ok(again.send && again.stage === 3);
});

test('opt-out and shared cooldown', () => {
    assert.equal(decideOutreach({ ...base, outreachEnabled: false, lastUserMessageAt: daysAgo(3.2) }).send, false);
    assert.deepEqual(decideOutreach({ ...base, lastUserMessageAt: daysAgo(3.2), lastOutreachAt: new Date(now.getTime() - 5 * 3600000) }), { send: false, reason: 'recent outreach (shared cooldown)' });
});

test('email only at 3 and 7 days and only when opted in', () => {
    assert.equal(shouldEmail(1, { hasEmail: true }), false);
    assert.equal(shouldEmail(3, { hasEmail: true }), true);
    assert.equal(shouldEmail(7, { hasEmail: true, marketingOptOut: true }), false);
    assert.equal(shouldEmail(7, { hasEmail: true, notifsEnabled: false }), false);
    assert.equal(shouldEmail(3, { hasEmail: false }), false);
});

test('outreach text is never explicit and has no media tags', () => {
    assert.equal(isSafeOutreachText('Hey you, I missed you today 💕'), true);
    assert.equal(isSafeOutreachText('miss you [IMAGE: me in bed]'), false);
    assert.equal(isSafeOutreachText('I want you naked'), false);
    assert.equal(isSafeOutreachText(''), false);
});

test('run summary: counts only, short reason keys, no ids/emails/text', () => {
    const s = summarizeOutreachRun({
        dryRun: false,
        scanned: 9,
        dispatched: [
            { userId: 'user_secret_1', stage: 3, emailSent: true, messageInserted: true } as any,
            { userId: 'user_secret_2', stage: 1, emailSent: false, messageInserted: true } as any,
            { userId: 'user_secret_3', stage: 7, emailSent: true, messageInserted: true } as any,
        ],
        skipped: [
            { userId: 'user_secret_4', reason: 'quiet hours' } as any,
            { userId: 'user_secret_5', reason: 'quiet hours' } as any,
            { userId: 'user_secret_6', reason: 'recent outreach (shared cooldown)' } as any,
            { userId: 'user_secret_7', reason: 'not away long enough' } as any,
            { userId: 'user_secret_8', reason: 'stage already sent' } as any,
            { userId: 'user_secret_9', stage: 3, reason: 'Resend failed for someone@example.com' } as any,
        ],
        ms: 1234.4,
    });
    assert.deepEqual(s, {
        dryRun: false, scanned: 9, dispatched: 3, emails: 2, skipped: 6, notChecked: 0,
        byReason: { quiet_hours: 2, cooldown: 1, not_away: 1, stage_sent: 1, dispatch_failed: 1 },
        byStage: { '1': 1, '3': 1, '7': 1 },
        ms: 1234,
    });
    const line = formatOutreachSummary(s);
    assert.equal(line,
        '[Outreach] run done dryRun=false scanned=9 dispatched=3 emails=2 skipped=6 notChecked=0 ' +
        'byReason={cooldown:1,dispatch_failed:1,not_away:1,quiet_hours:2,stage_sent:1} byStage={1:1,3:1,7:1} ms=1234');
    assert.doesNotMatch(line, /user_secret|@|Resend/);
    assert.doesNotMatch(line, /"/); // safe to grep out of the JSON response
});

test('run summary: reason keys cover every decideOutreach reason', () => {
    assert.equal(outreachReasonKey('user turned off companion messages'), 'opted_out');
    assert.equal(outreachReasonKey('no user message yet'), 'no_message');
    assert.equal(outreachReasonKey('all stages sent; waiting for user'), 'all_sent');
    assert.equal(outreachReasonKey('higher stage already sent'), 'higher_stage_sent');
    assert.equal(outreachReasonKey(undefined), 'dispatch_failed');
});

test('run summary: dry run counts planned emails; cap leaves candidates unchecked; empty run', () => {
    const dry = summarizeOutreachRun({ dryRun: true, scanned: 30, dispatched: [{ stage: 3, email: true }, { stage: 1, email: false }], skipped: [], ms: 5 });
    assert.equal(dry.emails, 1);
    assert.equal(dry.notChecked, 28);
    assert.match(formatOutreachSummary(dry), /^\[Outreach\] run done dryRun=true scanned=30 dispatched=2 emails=1 skipped=0 notChecked=28 byReason=\{\} byStage=\{1:1,3:1\} ms=5$/);
    const empty = summarizeOutreachRun({ dryRun: false, scanned: 0, dispatched: [], skipped: [], ms: 0 });
    assert.equal(formatOutreachSummary(empty), '[Outreach] run done dryRun=false scanned=0 dispatched=0 emails=0 skipped=0 notChecked=0 byReason={} byStage={} ms=0');
});

test('normalizeUserMetadata: reads double-encoded and array metadata so the cooldown sees past sends', async () => {
    const { normalizeUserMetadata } = await import('../companion-outreach');
    const sentAt = new Date(now.getTime() - 3600000).toISOString();
    const obj = { last_timezone: 'America/Chicago', last_outreach_at: sentAt };
    assert.deepEqual(normalizeUserMetadata(JSON.stringify(obj)), obj);
    assert.deepEqual(normalizeUserMetadata(JSON.stringify(JSON.stringify(obj))), obj);
    // what `jsonb string || jsonb_build_object(...)` produced in production
    const arr = [JSON.stringify({ last_timezone: 'America/Chicago' }), { companion_outreach: JSON.stringify({ anchor: 'a', stages_sent: [3] }), last_outreach_at: sentAt }];
    const m = normalizeUserMetadata(arr);
    assert.equal(m.last_timezone, 'America/Chicago');
    assert.equal(m.last_outreach_at, sentAt);
    assert.deepEqual(m.companion_outreach, { anchor: 'a', stages_sent: [3] });
    assert.deepEqual(normalizeUserMetadata(null), {});
    assert.deepEqual(normalizeUserMetadata('not json'), {});
    // with normalized metadata, a send an hour ago blocks the next run
    const d = decideOutreach({ ...base, lastUserMessageAt: daysAgo(3.2), lastOutreachAt: new Date(m.last_outreach_at), state: m.companion_outreach });
    assert.deepEqual(d, { send: false, reason: 'recent outreach (shared cooldown)' });
});
