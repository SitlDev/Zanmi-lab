/**
 * Server-side guard against generating the same chat photo twice.
 *
 * /api/chat/image was only idempotent per message AFTER a photo was saved. A second request for
 * the same photo while the first was still running, or for a duplicate copy of the same
 * companion message, started a second full generation (live test Nov 18: fal + face refine +
 * scans ran twice, ~35s of extra provider work).
 *
 * Requests are keyed by user + the photo prompt from the companion's [IMAGE: ...] tag. While one
 * is running, or for a short time after it succeeds, the same key reuses that result. Failures
 * are not cached, so "Retry" always runs a fresh generation.
 *
 * In-memory: covers one server process (Zanmi runs a single Railway instance today).
 */

export const IMAGE_DEDUPE_TTL_MS = 90_000;

export function imageDedupeKey(userId: string, prompt: string): string {
    const p = (prompt || '').toLowerCase().replace(/\s+/g, ' ').trim();
    return `${userId}::${p}`;
}

interface Entry<T> {
    promise: Promise<T>;
    settledAt?: number;
}

export class ImageRequestDeduper<T extends { success?: boolean } = { success?: boolean }> {
    private entries = new Map<string, Entry<T>>();

    constructor(private ttlMs = IMAGE_DEDUPE_TTL_MS, private now: () => number = () => Date.now()) {}

    run(key: string, fn: () => Promise<T>): { promise: Promise<T>; joined: boolean } {
        this.prune();
        const existing = this.entries.get(key);
        if (existing) return { promise: existing.promise, joined: true };

        const entry: Entry<T> = { promise: Promise.resolve() as unknown as Promise<T> };
        entry.promise = (async () => {
            try {
                const result = await fn();
                if (result && result.success) {
                    entry.settledAt = this.now();
                } else if (this.entries.get(key) === entry) {
                    this.entries.delete(key);
                }
                return result;
            } catch (err) {
                if (this.entries.get(key) === entry) this.entries.delete(key);
                throw err;
            }
        })();
        this.entries.set(key, entry);
        return { promise: entry.promise, joined: false };
    }

    size(): number {
        this.prune();
        return this.entries.size;
    }

    private prune(): void {
        const t = this.now();
        for (const [k, e] of this.entries) {
            if (e.settledAt !== undefined && t - e.settledAt >= this.ttlMs) this.entries.delete(k);
        }
    }
}

const globalForDedupe = globalThis as unknown as { __zanmiImageDeduper?: ImageRequestDeduper<any> };
export const imageRequestDeduper: ImageRequestDeduper<any> =
    globalForDedupe.__zanmiImageDeduper || (globalForDedupe.__zanmiImageDeduper = new ImageRequestDeduper<any>());
