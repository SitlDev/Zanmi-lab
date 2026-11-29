#!/usr/bin/env node
/**
 * Decode any public/images/*.b64 files into the matching binary next to them.
 * Used so a JPEG can travel through text-only git tooling and still land at
 * /images/bf-couple-lake.jpg after build (copied from apps/web/public).
 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const imagesDir = join(dirname(fileURLToPath(import.meta.url)), '../public/images');
if (!existsSync(imagesDir)) {
    mkdirSync(imagesDir, { recursive: true });
}

let decoded = 0;
for (const name of readdirSync(imagesDir)) {
    if (!name.endsWith('.b64')) continue;
    const src = join(imagesDir, name);
    const dest = join(imagesDir, name.slice(0, -4));
    const bytes = Buffer.from(readFileSync(src, 'utf8').replace(/\s+/g, ''), 'base64');
    if (bytes.length === 0) {
        throw new Error(`${name} did not decode to any bytes`);
    }
    writeFileSync(dest, bytes);
    decoded++;
    console.log(`decoded ${name} -> ${name.slice(0, -4)} (${bytes.length} bytes)`);
}
if (decoded === 0) {
    console.log('decode-public-assets: no .b64 files found');
}
