/**
 * Meta Marketing API (read-only) — ad spend and results for the admin dashboard.
 *
 * Needs two environment variables:
 *   META_ADS_TOKEN       a System User access token with the `ads_read` permission
 *                        (Business Settings → System users → Generate token).
 *   META_AD_ACCOUNT_ID   the Zanmi ad account id, with or without the "act_" prefix.
 *
 * This is separate from META_CAPI_TOKEN (Conversions API), which can send events
 * but cannot read spend. Never throws; returns { configured: false } when unset.
 */

const GRAPH = 'https://graph.facebook.com/v21.0';
const CACHE_MS = 10 * 60 * 1000;

export interface MetaAdsCampaign {
    id: string;
    name: string;
    spend: number;
    impressions: number;
    clicks: number;
}

export interface MetaAdsSummary {
    configured: boolean;
    ok: boolean;
    error?: string;
    currency?: string;
    days: number;
    spend: number;
    impressions: number;
    clicks: number;
    ctr: number;            // percent
    cpc: number;            // currency units
    metaRegistrations: number; // CompleteRegistration events Meta attributes to ads
    metaPurchases: number;     // Purchase/Subscribe events Meta attributes to ads
    campaigns: MetaAdsCampaign[];
    fetchedAt: string;
}

let cache: { at: number; days: number; data: MetaAdsSummary } | null = null;

function accountId(): string {
    const raw = (process.env.META_AD_ACCOUNT_ID || '').trim();
    if (!raw) return '';
    return raw.startsWith('act_') ? raw : `act_${raw}`;
}

const sumActions = (actions: any[] | undefined, types: string[]) =>
    (actions || []).filter(a => types.includes(a.action_type)).reduce((s, a) => s + Number(a.value || 0), 0);

async function graphGet(path: string, params: Record<string, string>, token: string) {
    const qs = new URLSearchParams({ ...params, access_token: token });
    const res = await fetch(`${GRAPH}/${path}?${qs.toString()}`, { cache: 'no-store' });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body?.error) {
        // Meta error messages don't contain the token; keep them short anyway.
        const msg = body?.error?.message || `HTTP ${res.status}`;
        throw new Error(String(msg).slice(0, 200));
    }
    return body;
}

export async function getMetaAdsSummary(days = 30, opts?: { refresh?: boolean }): Promise<MetaAdsSummary> {
    const token = (process.env.META_ADS_TOKEN || '').trim();
    const act = accountId();
    const empty: MetaAdsSummary = {
        configured: !!(token && act), ok: false, days, spend: 0, impressions: 0, clicks: 0, ctr: 0, cpc: 0,
        metaRegistrations: 0, metaPurchases: 0, campaigns: [], fetchedAt: new Date().toISOString(),
    };
    if (!token || !act) return empty;

    if (!opts?.refresh && cache && cache.days === days && Date.now() - cache.at < CACHE_MS) return cache.data;

    const until = new Date();
    const since = new Date(Date.now() - (days - 1) * 864e5);
    const time_range = JSON.stringify({ since: since.toISOString().slice(0, 10), until: until.toISOString().slice(0, 10) });

    try {
        const [acct, totals, byCampaign] = await Promise.all([
            graphGet(act, { fields: 'currency' }, token),
            graphGet(`${act}/insights`, { level: 'account', time_range, fields: 'spend,impressions,clicks,ctr,cpc,actions' }, token),
            graphGet(`${act}/insights`, { level: 'campaign', time_range, fields: 'campaign_id,campaign_name,spend,impressions,clicks', limit: '50' }, token),
        ]);

        const t = totals?.data?.[0] || {};
        const data: MetaAdsSummary = {
            configured: true,
            ok: true,
            currency: acct?.currency || 'USD',
            days,
            spend: Number(t.spend || 0),
            impressions: Number(t.impressions || 0),
            clicks: Number(t.clicks || 0),
            ctr: Number(t.ctr || 0),
            cpc: Number(t.cpc || 0),
            metaRegistrations: sumActions(t.actions, ['complete_registration', 'offsite_conversion.fb_pixel_complete_registration']),
            metaPurchases: sumActions(t.actions, ['purchase', 'offsite_conversion.fb_pixel_purchase', 'subscribe', 'offsite_conversion.fb_pixel_subscribe']),
            campaigns: (byCampaign?.data || [])
                .map((c: any) => ({
                    id: String(c.campaign_id),
                    name: c.campaign_name || 'Untitled campaign',
                    spend: Number(c.spend || 0),
                    impressions: Number(c.impressions || 0),
                    clicks: Number(c.clicks || 0),
                }))
                .sort((a: MetaAdsCampaign, b: MetaAdsCampaign) => b.spend - a.spend)
                .slice(0, 5),
            fetchedAt: new Date().toISOString(),
        };
        cache = { at: Date.now(), days, data };
        return data;
    } catch (e) {
        console.warn('[Meta Ads] insights failed:', (e as Error).message);
        return { ...empty, error: (e as Error).message };
    }
}
