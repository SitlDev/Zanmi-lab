/** Run: npx tsx --test src/lib/__tests__/photo-delivery-pose.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    asksForFullBody,
    detectRequestedPose,
    isStandingSexAct,
    resolvePoseFraming,
    soloExplicitPose,
} from '../pose-framing';
import { findImageTargetId, isDuplicateSend, mergeImageMetadata, DUPLICATE_SEND_WINDOW_MS } from '../chat-delivery';
import { ImageRequestDeduper, imageDedupeKey, IMAGE_DEDUPE_TTL_MS } from '../image-request-dedupe';
import { canOverlapScanWithFaceRefine } from '../scan-overlap';

const INTERCOURSE_RE = /\b(intercourse|against (?:the )?wall|lifted|legs wrapped|penetrat\w*|missionary|cowgirl|doggy)\b/i;

// ── Pose wording ────────────────────────────────────────────────────────────

test('lying request never gets "standing pose", even if the IMAGE tag says standing / full body', () => {
    const out = resolvePoseFraming({
        userMessage: 'Send me a nude photo of you lying on the bed',
        prompt: 'a woman with long dark hair, full body, standing by the bed, nude',
        dialogue: 'Here you go 💕',
    });
    assert.ok(out);
    assert.doesNotMatch(out!, /standing/i);
    assert.match(out!, /lying/i);
});

test('seated café selfie never gets "standing pose"', () => {
    const out = resolvePoseFraming({
        userMessage: 'Send me a selfie of you at a coffee shop',
        prompt: 'a woman with long straight dark hair, in a casual crewneck t-shirt and blue denim jeans, seated at a cozy indoor coffee shop with warm light',
        dialogue: 'Here you go 💕',
        isSelfie: true,
    });
    assert.ok(out === null || !/standing/i.test(out));
    assert.match(out || '', /sitting|seated/i);
    assert.doesNotMatch(out || '', /full-body|head-to-toe/i, 'selfie should not be forced to full body');
});

test('selfie with no pose mentioned anywhere stays neutral', () => {
    const out = resolvePoseFraming({
        userMessage: 'Send me a selfie of you at a coffee shop',
        prompt: 'a woman with long straight dark hair at a coffee shop',
        dialogue: 'Here you go 💕',
        isSelfie: true,
    });
    assert.equal(out, null);
});

test('"full body" adds head-to-toe framing but no invented pose', () => {
    const out = resolvePoseFraming({ userMessage: 'full body photo of you in a red dress', prompt: 'a woman in a red dress' });
    assert.ok(out);
    assert.match(out!, /head-to-toe/);
    assert.doesNotMatch(out!, /standing/i);
});

test('standing is kept when the user actually asks for it', () => {
    const out = resolvePoseFraming({ userMessage: 'photo of you standing on the balcony', prompt: 'a woman on a balcony' });
    assert.match(out || '', /standing/i);
});

test('the current user message wins over the IMAGE tag', () => {
    assert.equal(detectRequestedPose('sitting on the bed'), 'sitting');
    assert.equal(detectRequestedPose('sitting up in bed'), 'sitting');
    assert.equal(detectRequestedPose('lying in bed'), 'lying');
    assert.equal(detectRequestedPose('a woman at a cafe'), null);
    const out = resolvePoseFraming({ userMessage: 'pic of you sitting at your desk', prompt: 'standing by the window' });
    assert.match(out || '', /sitting/i);
    assert.doesNotMatch(out || '', /standing/i);
    assert.equal(asksForFullBody('head to toe'), true);
});

// ── Solo explicit: no injected sex act ──────────────────────────────────────

test('plain "standing" / "standing pose" is not a standing sex act', () => {
    assert.equal(isStandingSexAct('full-body shot, standing pose, complete head-to-toe view'), false);
    assert.equal(isStandingSexAct('standing by the bed'), false);
    assert.equal(isStandingSexAct('pinned against the wall'), true);
    assert.equal(isStandingSexAct('standing sex in the shower'), true);
    assert.equal(isStandingSexAct('against the wall, on the kitchen counter'), false);
});

test('solo explicit lying request gets a solo lying pose, never an intercourse / against-wall phrase', () => {
    const solo = soloExplicitPose(
        'a woman lying nude on the bed, full-body shot, standing pose, complete head-to-toe view',
        'nude photo of you lying on the bed',
    );
    assert.match(solo.pose, /solo/);
    assert.match(solo.pose, /lying/);
    assert.doesNotMatch(solo.pose, INTERCOURSE_RE);
    assert.doesNotMatch(solo.camera, INTERCOURSE_RE);
    assert.doesNotMatch(`${solo.pose} ${solo.camera}`, /standing/i);
});

test('solo explicit with no pose stays neutral and solo', () => {
    const solo = soloExplicitPose('nude photo', 'send me a nude');
    assert.match(solo.pose, /^solo/);
    assert.doesNotMatch(`${solo.pose} ${solo.camera}`, INTERCOURSE_RE);
});

// ── Duplicate delivery ──────────────────────────────────────────────────────

test('same text sent twice within the window is a duplicate; different text or later send is not', () => {
    const t0 = 1_000_000;
    const last = { content: 'Send me a selfie of you at a coffee shop', at: t0 };
    assert.equal(isDuplicateSend(null, last.content, t0), false);
    assert.equal(isDuplicateSend(last, '  Send me a selfie of you at a coffee shop ', t0 + 300), true);
    assert.equal(isDuplicateSend(last, 'Send me another one', t0 + 300), false);
    assert.equal(isDuplicateSend(last, last.content, t0 + DUPLICATE_SEND_WINDOW_MS + 1), false);
});

test('finished photo finds its bubble by local id, or by DB id after a history sync swapped it', () => {
    const before = [{ id: '1795032053000', metadata: { isGeneratingImage: true } }];
    assert.equal(findImageTargetId(before, '1795032053000', 'db-uuid-1'), '1795032053000');
    const afterSync = [{ id: 'db-uuid-1', metadata: { dbId: 'db-uuid-1', isGeneratingImage: true } }];
    assert.equal(findImageTargetId(afterSync, '1795032053000', 'db-uuid-1'), 'db-uuid-1');
    const afterSyncKeptLocal = [{ id: 'x', metadata: { dbId: 'db-uuid-1' } }];
    assert.equal(findImageTargetId(afterSyncKeptLocal, '1795032053000', 'db-uuid-1'), 'x');
    assert.equal(findImageTargetId(afterSync, '1795032053000', undefined), null);
});

test('history sync: DB photo beats a stale local "generating" flag', () => {
    const merged = mergeImageMetadata(
        { imageUrl: '/api/media/abc', isGeneratingImage: false } as Record<string, any>,
        { isGeneratingImage: true, imagePrompt: 'selfie', imageError: 'old' } as Record<string, any>,
    );
    assert.equal(merged.imageUrl, '/api/media/abc');
    assert.equal(merged.isGeneratingImage, false);
    assert.equal(merged.imageError, undefined);
    assert.equal(merged.imagePrompt, 'selfie');
    const stillRunning = mergeImageMetadata({} as Record<string, any>, { isGeneratingImage: true } as Record<string, any>);
    assert.equal(stillRunning.isGeneratingImage, true);
});

test('server: two requests for the same photo run ONE generation', async () => {
    const d = new ImageRequestDeduper<{ success: boolean; url?: string }>();
    let calls = 0;
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const gen = async () => { calls++; await gate; return { success: true, url: '/api/media/1' }; };
    const key = imageDedupeKey('user-1', 'a woman at a coffee shop');
    const a = d.run(key, gen);
    const b = d.run(imageDedupeKey('user-1', '  A woman at a   coffee shop '), gen);
    assert.equal(a.joined, false);
    assert.equal(b.joined, true);
    release();
    const [ra, rb] = await Promise.all([a.promise, b.promise]);
    assert.equal(calls, 1);
    assert.equal(ra.url, rb.url);
    // Just finished: a late duplicate reuses it too.
    const c = d.run(key, gen);
    assert.equal(c.joined, true);
    assert.equal((await c.promise).url, '/api/media/1');
    assert.equal(calls, 1);
});

test('server: other users / prompts are independent; failures and expired results are not reused', async () => {
    let now = 0;
    const d = new ImageRequestDeduper<{ success: boolean }>(IMAGE_DEDUPE_TTL_MS, () => now);
    let calls = 0;
    const ok = async () => { calls++; return { success: true }; };
    await d.run(imageDedupeKey('u1', 'p'), ok).promise;
    assert.equal(d.run(imageDedupeKey('u2', 'p'), ok).joined, false);
    assert.equal(d.run(imageDedupeKey('u1', 'other'), ok).joined, false);

    const fail = async () => { calls++; return { success: false }; };
    await d.run(imageDedupeKey('u3', 'p'), fail).promise;
    assert.equal(d.run(imageDedupeKey('u3', 'p'), ok).joined, false, 'retry after a failed photo must run again');

    const boom = async (): Promise<{ success: boolean }> => { calls++; throw new Error('provider down'); };
    await assert.rejects(d.run(imageDedupeKey('u4', 'p'), boom).promise);
    assert.equal(d.run(imageDedupeKey('u4', 'p'), ok).joined, false);

    now += IMAGE_DEDUPE_TTL_MS + 1;
    assert.equal(d.run(imageDedupeKey('u1', 'p'), ok).joined, false, 'expired result is not reused');
});

test('scan/refine overlap only for non-explicit photos', () => {
    assert.equal(canOverlapScanWithFaceRefine({ isExplicit: false }), true);
    assert.equal(canOverlapScanWithFaceRefine({ isExplicit: true }), false);
});
