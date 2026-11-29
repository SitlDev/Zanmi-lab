/** Run: npx tsx --test src/lib/__tests__/nsfw-placeholder.test.ts (from apps/web). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import {
    detectNsfwPlaceholderImage,
    providerFlagsNsfwPlaceholder,
    decidePlaceholderRecovery,
    urlLooksLikeNsfwPlaceholder,
    acceptGeneratedPhotoUrl,
} from '../nsfw-placeholder';

async function detailedPhoto(): Promise<Buffer> {
    const w = 320;
    const h = 480;
    const raw = Buffer.alloc(w * h * 3);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 3;
            // High-frequency clothing / produce / market stall texture
            const stripe = ((x >> 3) + (y >> 2)) % 2 === 0 ? 40 : 0;
            raw[i] = 90 + ((x * 13 + y * 7) % 90) + stripe;
            raw[i + 1] = 70 + ((x * 5 + y * 11) % 110);
            raw[i + 2] = 60 + ((x * 17 + y) % 80);
            // A sharper "face" patch
            if (x > 110 && x < 210 && y > 60 && y < 180) {
                raw[i] = 200 - ((x + y) % 30);
                raw[i + 1] = 150 - ((x * 3) % 20);
                raw[i + 2] = 120;
            }
        }
    }
    return sharp(raw, { raw: { width: w, height: h, channels: 3 } }).jpeg({ quality: 90 }).toBuffer();
}

async function overlayOf(base: Buffer): Promise<Buffer> {
    const blurred = await sharp(base).blur(18).modulate({ brightness: 0.72 }).toBuffer();
    const { width, height } = await sharp(blurred).metadata();
    const w = width || 320;
    const h = height || 480;
    const caption = Buffer.from(`
        <svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
          <rect width="100%" height="100%" fill="rgba(0,0,0,0.18)"/>
          <text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle"
                font-family="Arial, Helvetica, sans-serif" font-size="${Math.max(12, Math.round(w / 18))}"
                fill="white" opacity="0.92">NSFW Content Detected</text>
        </svg>
    `);
    return sharp(blurred).composite([{ input: caption, blend: 'over' }]).jpeg({ quality: 85 }).toBuffer();
}

test('lifestyle ModelsLab/Fal paths keep the overlay-stamping checker off', () => {
    const chat = fs.readFileSync(path.join(process.cwd(), 'src/actions/chat.ts'), 'utf8');
    assert.match(chat, /const useSafetyChecker = false/);
    assert.equal((chat.match(/fal\.subscribe\("fal-ai\/face-swap"/g) || []).length, 4);
    assert.ok((chat.match(/enable_safety_checker: false/g) || []).length >= 4);
});

test('provider flags: Fal has_nsfw_concepts and ModelsLab meta', () => {
    assert.equal(providerFlagsNsfwPlaceholder({ has_nsfw_concepts: [true] }), true);
    assert.equal(providerFlagsNsfwPlaceholder({ images: [{ url: 'x', has_nsfw_concept: true }] }), true);
    assert.equal(providerFlagsNsfwPlaceholder({ meta: { nsfw_content_detected: true } }), true);
    assert.equal(providerFlagsNsfwPlaceholder({ has_nsfw_concepts: [false], images: [{ url: 'x' }] }), false);
    assert.equal(providerFlagsNsfwPlaceholder(null), false);
});

test('recovery: lifestyle overlay with checker on retries without checker; explicit overlay is rejected', () => {
    assert.equal(decidePlaceholderRecovery({ flagged: false, isExplicitRequest: false, usedProviderSafetyChecker: true }), 'deliver');
    assert.equal(decidePlaceholderRecovery({ flagged: true, isExplicitRequest: false, usedProviderSafetyChecker: true }), 'retry_without_checker');
    assert.equal(decidePlaceholderRecovery({ flagged: true, isExplicitRequest: false, usedProviderSafetyChecker: false }), 'reject');
    assert.equal(decidePlaceholderRecovery({ flagged: true, isExplicitRequest: true, usedProviderSafetyChecker: false }), 'reject');
    assert.equal(decidePlaceholderRecovery({ flagged: true, isExplicitRequest: true, usedProviderSafetyChecker: true }), 'reject');
});

test('visual detector: safety-checker overlay is flagged; a sharp lifestyle photo is not', async () => {
    const photo = await detailedPhoto();
    const overlay = await overlayOf(photo);
    assert.equal(await detectNsfwPlaceholderImage(photo), false);
    assert.equal(await detectNsfwPlaceholderImage(overlay), true);
});

test('visual detector: bokeh without the overlay caption is not flagged', async () => {
    const photo = await detailedPhoto();
    const bokeh = await sharp(photo).blur(2).jpeg().toBuffer();
    assert.equal(await detectNsfwPlaceholderImage(bokeh), false);
});

test('acceptGeneratedPhotoUrl: lifestyle overlay with checker on asks for a retry; otherwise rejects', async () => {
    const overlay = await overlayOf(await detailedPhoto());
    const dataUri = `data:image/jpeg;base64,${overlay.toString('base64')}`;
    const retry = await acceptGeneratedPhotoUrl(dataUri, {
        source: 'test',
        isExplicitRequest: false,
        usedProviderSafetyChecker: true,
    });
    assert.equal(retry.url, null);
    assert.equal(retry.recovery, 'retry_without_checker');
    const reject = await acceptGeneratedPhotoUrl(dataUri, {
        source: 'test',
        isExplicitRequest: true,
        usedProviderSafetyChecker: false,
    });
    assert.equal(reject.recovery, 'reject');
    const photo = `data:image/jpeg;base64,${(await detailedPhoto()).toString('base64')}`;
    const ok = await acceptGeneratedPhotoUrl(photo, {
        source: 'test',
        isExplicitRequest: false,
        usedProviderSafetyChecker: false,
    });
    assert.equal(ok.recovery, 'deliver');
    assert.equal(ok.url, photo);
});

test('url helper: payload flag short-circuits without fetching; data URI uses pixels', async () => {
    let fetches = 0;
    const fetchImpl = (async () => {
        fetches++;
        return new Response('nope');
    }) as unknown as typeof fetch;
    assert.equal(await urlLooksLikeNsfwPlaceholder('https://example.invalid/x.jpg', {
        payload: { has_nsfw_concepts: [true] },
        fetchImpl,
    }), true);
    assert.equal(fetches, 0);

    const overlay = await overlayOf(await detailedPhoto());
    const dataUri = `data:image/jpeg;base64,${overlay.toString('base64')}`;
    assert.equal(await urlLooksLikeNsfwPlaceholder(dataUri), true);
});
