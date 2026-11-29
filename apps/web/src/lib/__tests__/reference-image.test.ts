/** Run: npx tsx --test src/lib/__tests__/reference-image.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    allUserFacingReferenceCopy,
    containsForbiddenPhotoJargon,
    REFERENCE_IMAGE_USER_MESSAGES,
    validateReferenceImageDimensions,
    validateReferenceImageFileMeta,
} from '../reference-image-requirements';
import {
    classifyFalPhotoError,
    detectImageFormat,
    inspectReferenceImageBuffer,
    normalizeImageForProvider,
    PHOTO_REFINE_UNPROCESSABLE_LOG_PREFIX,
    shouldRetryPhotoAttempt,
} from '../reference-image';
import { FACE_SWAP_FAILED_NOTICE, REFERENCE_IMAGE_REJECTED_NOTICE } from '../face-swap-retry';

async function jpegBuf(width: number, height: number): Promise<Buffer> {
    const sharp = (await import('sharp')).default;
    return sharp({
        create: { width, height, channels: 3, background: { r: 180, g: 140, b: 110 } },
    }).jpeg().toBuffer();
}

test('user-facing photo copy never mentions face-swap jargon', () => {
    for (const s of [
        ...allUserFacingReferenceCopy(),
        FACE_SWAP_FAILED_NOTICE,
        REFERENCE_IMAGE_REJECTED_NOTICE,
    ]) {
        assert.equal(containsForbiddenPhotoJargon(s), false, s);
    }
    assert.equal(containsForbiddenPhotoJargon('Your face will be swapped into couple scenes.'), true);
});

test('file meta: reject gif/heic/huge/tiny; accept jpeg', () => {
    assert.equal(validateReferenceImageFileMeta({ type: 'image/gif', size: 40_000, name: 'x.gif' }).ok, false);
    assert.equal(validateReferenceImageFileMeta({ type: 'image/heic', size: 40_000, name: 'x.heic' }).ok, false);
    assert.equal(validateReferenceImageFileMeta({ type: 'image/jpeg', size: 80, name: 'x.jpg' }).ok, false);
    assert.equal(validateReferenceImageFileMeta({ type: 'image/jpeg', size: 12_000_000, name: 'x.jpg' }).ok, false);
    assert.equal(validateReferenceImageFileMeta({ type: 'image/jpeg', size: 40_000, name: 'x.jpg' }).ok, true);
    assert.equal(validateReferenceImageFileMeta({ type: '', size: 40_000, name: 'portrait.webp' }).ok, true);
});

test('dimensions: reject tiny, huge, and extreme aspect', () => {
    assert.equal(validateReferenceImageDimensions(64, 64).ok, false);
    assert.equal(validateReferenceImageDimensions(8000, 800).ok, false);
    assert.equal(validateReferenceImageDimensions(2000, 200).ok, false);
    assert.equal(validateReferenceImageDimensions(800, 1000).ok, true);
});

function hasSharp(): boolean {
    try {
        require.resolve('sharp');
        return true;
    } catch {
        return false;
    }
}

test('inspect: gif magic is rejected; jpeg portrait is accepted', async (t) => {
    if (!hasSharp()) { t.skip('sharp not installed'); return; }
    const gif = Buffer.from('GIF89a........');
    assert.equal(detectImageFormat(gif), 'gif');
    const gifCheck = await inspectReferenceImageBuffer(Buffer.concat([gif, Buffer.alloc(3000)]));
    assert.equal(gifCheck.ok, false);

    const ok = await inspectReferenceImageBuffer(await jpegBuf(640, 800));
    assert.equal(ok.ok, true);
});

test('normalize: 160×160 preset is upscaled when allowed, rejected otherwise', async (t) => {
    if (!hasSharp()) { t.skip('sharp not installed'); return; }
    const tiny = await jpegBuf(160, 160);
    const rejected = await normalizeImageForProvider(tiny);
    assert.equal(rejected.ok, false);
    if (!rejected.ok) assert.equal(rejected.message, REFERENCE_IMAGE_USER_MESSAGES.tooSmallPx);

    const up = await normalizeImageForProvider(tiny, { allowUpscaleBelowMin: true });
    assert.equal(up.ok, true);
    if (up.ok) {
        assert.ok(up.width >= 512 && up.height >= 512);
        assert.equal(up.mime, 'image/jpeg');
        assert.equal(detectImageFormat(up.buffer), 'jpeg');
    }
});

test('422 classify: loggable body, no same-payload retry; secrets redacted', () => {
    const err = {
        message: 'Unprocessable Entity',
        status: 422,
        body: {
            type: 'image_too_small',
            msg: 'Image too small',
            authorization: 'Bearer secret-token',
            input: 'https://example.com/x.jpg?key=abc123',
        },
    };
    const info = classifyFalPhotoError(err);
    assert.equal(info.unprocessable, true);
    assert.equal(info.retrySamePayload, false);
    assert.equal(info.retryAfterNormalize, true);
    assert.equal(info.type, 'image_too_small');
    assert.match(info.bodySummary, /image_too_small/);
    assert.equal(info.bodySummary.includes('secret-token'), false);
    assert.equal(info.bodySummary.includes('abc123'), false);
    assert.equal(shouldRetryPhotoAttempt(err), false);
    assert.equal(shouldRetryPhotoAttempt(new Error('timed out after 14000ms')), true);
    assert.match(PHOTO_REFINE_UNPROCESSABLE_LOG_PREFIX, /PhotoRefine/);
});
