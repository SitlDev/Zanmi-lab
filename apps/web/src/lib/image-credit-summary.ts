/**
 * Client-safe image-wallet status helpers for /admin.
 * Keep server I/O (probes, db) in image-provider-credits.ts so the dashboard bundle stays clean.
 */

export type ImageCreditLevel = 'ok' | 'low' | 'empty' | 'unknown';
export type ImageCreditSource = 'generation' | 'probe';

export type ImageCreditStatus = {
    provider: string;
    level: ImageCreditLevel;
    label: string;
    usd?: number | null;
    source: ImageCreditSource;
    updatedAt: string;
};

export type ImageCreditSnapshot = {
    providers: Record<string, ImageCreditStatus>;
    probedAt?: string;
};

export function normalizeImageCreditProvider(name: string): string {
    const n = (name || '').toLowerCase().trim();
    if (n === 'google' || n === 'google gemini' || n === 'imagen') return 'gemini';
    if (n === 'fal.ai' || n === 'falai') return 'fal';
    if (n.startsWith('modelslab')) return 'modelslab';
    return n.split(/[/\s]/)[0] || n;
}

export function creditBadge(status: ImageCreditStatus | undefined): { text: string; tone: 'ok' | 'low' | 'empty' | 'unknown' } {
    if (!status) return { text: 'Not checked', tone: 'unknown' };
    if (status.level === 'ok') return { text: status.label, tone: 'ok' };
    if (status.level === 'low') return { text: `Low — ${status.label}`, tone: 'low' };
    if (status.level === 'empty') return { text: `Out of credit — ${status.label}`, tone: 'empty' };
    return { text: status.label, tone: 'unknown' };
}

export const IMAGE_CREDIT_DISPLAY_NAMES: Record<string, string> = {
    modelslab: 'ModelsLab',
    fal: 'fal',
    gemini: 'Gemini Imagen',
    novita: 'Novita',
    runpod: 'RunPod',
    civitai: 'Civitai',
    venice: 'Venice',
    segmind: 'Segmind',
    deepinfra: 'DeepInfra',
    prodia: 'Prodia',
};

const LEVEL_RANK: Record<ImageCreditLevel, number> = { empty: 0, low: 1, unknown: 2, ok: 3 };

export function displayNameForImageCreditProvider(id: string): string {
    return IMAGE_CREDIT_DISPLAY_NAMES[normalizeImageCreditProvider(id)] || id;
}

export type ImageCreditDashboardSummary = {
    probedAt?: string;
    worst: ImageCreditLevel;
    empty: ImageCreditStatus[];
    low: ImageCreditStatus[];
    ok: ImageCreditStatus[];
    unknown: ImageCreditStatus[];
    rows: ImageCreditStatus[];
    headline: string;
    shortHeadline: string;
    needsAttention: boolean;
};

function namesList(list: ImageCreditStatus[]): string {
    return list.map((s) => displayNameForImageCreditProvider(s.provider)).join(', ');
}

/** Compact status for the main /admin dashboard (banner, nav, stats). */
export function summarizeImageCreditSnapshot(
    snap: ImageCreditSnapshot | null | undefined,
): ImageCreditDashboardSummary {
    const rows = Object.values(snap?.providers || {}).sort(
        (a, b) => LEVEL_RANK[a.level] - LEVEL_RANK[b.level] || a.provider.localeCompare(b.provider),
    );
    const empty = rows.filter((r) => r.level === 'empty');
    const low = rows.filter((r) => r.level === 'low');
    const ok = rows.filter((r) => r.level === 'ok');
    const unknown = rows.filter((r) => r.level === 'unknown');
    const needsAttention = empty.length + low.length > 0;
    const worst: ImageCreditLevel = empty.length
        ? 'empty'
        : low.length
          ? 'low'
          : rows.length === 0
            ? 'unknown'
            : ok.length
              ? 'ok'
              : 'unknown';

    let headline = 'Image wallets not checked yet';
    let shortHeadline = 'Not checked';
    if (empty.length && low.length) {
        headline = `${namesList(empty)} out of credit; ${namesList(low)} low — top up before photos fail`;
        shortHeadline = `${empty.length} empty · ${low.length} low`;
    } else if (empty.length) {
        headline = `${namesList(empty)} ${empty.length === 1 ? 'is' : 'are'} out of credit — top up before photos fail`;
        shortHeadline = empty.length === 1 ? 'Out of credit' : `${empty.length} empty`;
    } else if (low.length) {
        headline = `${namesList(low)} ${low.length === 1 ? 'is' : 'are'} low on credit — top up soon`;
        shortHeadline = low.length === 1 ? 'Low' : `${low.length} low`;
    } else if (ok.length) {
        headline = 'Image wallets healthy';
        shortHeadline = 'Healthy';
    } else if (unknown.length) {
        headline = 'Image wallets checked (no prepaid balance on some engines)';
        shortHeadline = 'No balance API';
    }

    return {
        probedAt: snap?.probedAt,
        worst,
        empty,
        low,
        ok,
        unknown,
        rows,
        headline,
        shortHeadline,
        needsAttention,
    };
}
