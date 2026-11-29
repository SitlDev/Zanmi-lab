import { createHash } from 'crypto';

/**
 * Meta Conversions API (server-side). Does nothing unless both META_PIXEL_ID and
 * META_CAPI_TOKEN are set. Never throws: a failed send must not break a Stripe webhook.
 */
const PIXEL_ID = process.env.META_PIXEL_ID || process.env.NEXT_PUBLIC_META_PIXEL_ID || '';
const TOKEN = process.env.META_CAPI_TOKEN || '';

const sha256 = (v: string) => createHash('sha256').update(v.trim().toLowerCase()).digest('hex');

export async function sendMetaEvent(opts: {
    eventName: 'Purchase' | 'Subscribe' | 'CompleteRegistration';
    eventId: string;
    email?: string | null;
    externalId?: string | null;
    value?: number;
    currency?: string;
    sourceUrl?: string;
}) {
    if (!PIXEL_ID || !TOKEN) return;
    const user_data: Record<string, string[]> = {};
    if (opts.email) user_data.em = [sha256(opts.email)];
    if (opts.externalId) user_data.external_id = [sha256(opts.externalId)];
    const body = {
        data: [{
            event_name: opts.eventName,
            event_time: Math.floor(Date.now() / 1000),
            event_id: opts.eventId,
            action_source: 'website',
            event_source_url: opts.sourceUrl || 'https://zanmi.app/checkout/complete',
            user_data,
            custom_data: opts.value != null ? { value: opts.value, currency: (opts.currency || 'usd').toUpperCase() } : undefined,
        }],
    };
    try {
        const res = await fetch(`https://graph.facebook.com/v21.0/${PIXEL_ID}/events?access_token=${encodeURIComponent(TOKEN)}`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
        });
        if (!res.ok) console.warn('[Meta CAPI]', opts.eventName, res.status, (await res.text()).slice(0, 200));
    } catch (e) {
        console.warn('[Meta CAPI] send failed', (e as Error).message);
    }
}
