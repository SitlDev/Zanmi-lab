/**
 * Characterization harness for the companion photo pipeline (generateCompanionImage in src/actions/chat.ts).
 *
 * No network and no database: `@/lib/db` and `@/lib/system-settings` are replaced with in-memory stubs,
 * global fetch is replaced with a recorder, and Math.random is seeded. Every image provider answers HTTP 500,
 * so each run walks the whole engine queue and the recorded requests show the exact prompts, negatives, model
 * ids and engine order the pipeline produces. The minor-safety classifier answers "safe" (or "minor" when a
 * scenario asks for it) so the run reaches the engines.
 *
 * Needs Node's module mocks: run with `npx tsx --test --experimental-test-module-mocks <file>` (from apps/web).
 */
import { mock } from 'node:test';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SRC = path.resolve(__dirname, '../../src');
const fileUrl = (rel: string) => pathToFileURL(path.join(SRC, rel)).href;

export type Row = Record<string, any>;
export interface Scenario {
    /** Users row (plan_id, is_admin, email, metadata...). */
    user: Row;
    ageVerified?: boolean;
    /** Delivered photo count for the Gemini-first rule. */
    deliveredPhotos?: number;
    /** Recent assistant messages (newest first) returned to history lookups. */
    assistantHistory?: string[];
    /** Recent user messages (newest first). */
    userHistory?: string[];
    /** Partner row for lookups by user id. */
    partner?: Row;
    /** image_engines_config override (merged over defaults). */
    enginesConfig?: Row;
    /** Other system_settings values by key. */
    settings?: Row;
    /** Classifier verdict JSON (default: all false). */
    classifierVerdict?: Row;
    /** Free photos already used this month (free users). */
    freeQuotaUsed?: number;
    /** Classifier provider answers HTTP 500 (safety check unavailable). */
    classifierDown?: boolean;
    /** Env vars for this scenario (only fake values; no real keys are ever used). */
    env?: Record<string, string>;
    /** Optional per-request stub, checked before the default HTTP 500 (return null to fall through). */
    fetchOverride?: (url: string, body: any, init: any) => Promise<Response | null> | Response | null;
}

export interface Trace {
    sql: string[];
    fetch: { method: string; url: string; body: any }[];
    logs: string[];
    result: any;
}

let current: Scenario | null = null;
let trace: Trace | null = null;

function normSql(strings: TemplateStringsArray | string): string {
    const text = typeof strings === 'string' ? strings : strings.join('$?');
    return text.replace(/\s+/g, ' ').trim();
}

function answerSql(text: string): Row[] {
    const s = current!;
    const t = text.toLowerCase();
    if (t.includes('from users') && t.includes('age_verified')) return [{ age_verified: s.ageVerified !== false }];
    if (t.includes('from users')) return [{ email: 'user@example.test', gender: 'm', avatar_url: null, metadata: {}, ...s.user }];
    if (t.includes('count(id) as count') && t.includes("metadata->>'imageurl'")) return [{ count: String(s.deliveredPhotos ?? 0) }];
    if (t.includes('from messages') && t.includes("role = 'assistant'")) return (s.assistantHistory || []).map(content => ({ content, metadata: {} }));
    if (t.includes('from messages') && t.includes("role = 'user'")) return (s.userHistory || []).map(content => ({ content }));
    if (t.includes('from partners')) return s.partner ? [s.partner] : [];
    if (t.includes('count(*)::int as c')) return [{ c: 0 }];
    if (t.includes('insert into image_quota')) return (s.freeQuotaUsed ?? 0) >= 5 ? [] : [{ used: (s.freeQuotaUsed ?? 0) + 1 }];
    if (t.includes('from image_quota')) return [{ used: s.freeQuotaUsed ?? 0 }];
    return [];
}

// postgres.js fragments (lib/active-companion.ts builds nested sql`` fragments and sql('col') identifiers):
// a fragment used inside another query is inlined in the recorded text and dropped from the trace as a
// separate query; answers are chosen from the outer text only, so `FROM users` inside a fragment can't
// change which canned rows a query gets.
const FRAGMENT = Symbol('sqlFragment');
function makeSql() {
    const render = (strings: TemplateStringsArray, values: any[]) => {
        let full = strings[0];
        values.forEach((v, i) => {
            if (v && v[FRAGMENT]) {
                full += v[FRAGMENT].text;
                const at = trace?.sql.lastIndexOf(v[FRAGMENT].recorded) ?? -1;
                if (v[FRAGMENT].recorded && at >= 0) trace!.sql.splice(at, 1);
            } else full += '$?';
            full += strings[i + 1];
        });
        return normSql(full);
    };
    const fn: any = (strings: TemplateStringsArray | string, ...values: any[]) => {
        if (typeof strings === 'string') {
            return { [FRAGMENT]: { text: strings, recorded: null } };   // sql('identifier')
        }
        const text = render(strings, values);
        trace?.sql.push(text);
        const p: any = Promise.resolve(answerSql(normSql(strings)));
        p[FRAGMENT] = { text, recorded: text };
        return p;
    };
    fn.unsafe = (text: string, _values?: any[]) => {
        trace?.sql.push(normSql(text));
        const p: any = Promise.resolve([]);
        p[FRAGMENT] = { text: normSql(text), recorded: normSql(text) };
        return p;
    };
    fn.begin = async (cb: any) => cb(fn);
    fn.json = (v: any) => v;
    return fn;
}

const ENGINE_DEFAULTS = {
    gemini_enabled: false, novita_enabled: true, fal_enabled: true, civitai_enabled: true, prodia_enabled: true,
    runpod_enabled: true, deepinfra_enabled: true, segmind_enabled: true, modelslab_enabled: true, primary_engine: 'modelslab',
};

let installed = false;
export function installMocks() {
    if (installed) return;
    installed = true;
    const sql = makeSql();
    mock.module(fileUrl('lib/db.ts'), {
        namedExports: {
            sql,
            updateTable: async (table: string) => { trace?.sql.push(`updateTable ${table}`); return []; },
            upsertTable: async (table: string) => { trace?.sql.push(`upsertTable ${table}`); return []; },
        },
    });
    mock.module(fileUrl('lib/system-settings.ts'), {
        namedExports: {
            readSystemSetting: async (key: string, def: any) => {
                trace?.sql.push(`setting ${key}`);
                const v = current?.settings?.[key];
                return v === undefined ? def : v;
            },
            readImageEnginesConfig: async () => ({ ...ENGINE_DEFAULTS, ...(current?.enginesConfig || {}) }),
            readFreeUserCostConfig: async () => ({}),
            readTemporaryPremiumConfig: async () => ({ enabled: false, expires_at: null }),
        },
    });
    mock.module('server-only', { namedExports: {} });
}

function bodyOf(init: any): any {
    const b = init?.body;
    if (b == null) return null;
    if (typeof b === 'string') {
        try { return JSON.parse(b); } catch { return b.length > 2000 ? `${b.slice(0, 2000)}…` : b; }
    }
    if (typeof FormData !== 'undefined' && b instanceof FormData) {
        const o: Row = {};
        for (const [k, v] of b.entries()) o[k] = typeof v === 'string' ? v : '[blob]';
        return o;
    }
    return `[${Object.prototype.toString.call(b)}]`;
}

/** Long base64/data payloads are summarized so snapshots stay readable and stable. */
function scrub(v: any): any {
    if (typeof v === 'string') {
        if (v.startsWith('data:')) return `[data-uri ${v.slice(0, 30)}]`;
        return v.replace(/\b\d{13}\b/g, '<ts>').replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g, '<iso>');
    }
    if (Array.isArray(v)) return v.map(scrub);
    if (v && typeof v === 'object') {
        const o: Row = {};
        for (const k of Object.keys(v)) o[k] = /^(key|api_key|apikey|token)$/i.test(k) ? '<redacted>' : scrub(v[k]);
        return o;
    }
    return v;
}

function urlOf(input: any): string {
    const raw = typeof input === 'string' ? input : input?.url || String(input);
    try {
        const u = new URL(raw);
        for (const k of [...u.searchParams.keys()]) if (/key|token/i.test(k)) u.searchParams.set(k, '<redacted>');
        return u.toString();
    } catch { return raw; }
}

function json(status: number, obj: any) {
    return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } });
}

async function fakeFetch(input: any, init?: any): Promise<Response> {
    const url = urlOf(input);
    const method = (init?.method || (typeof input === 'object' && input?.method) || 'GET').toUpperCase();
    const body = bodyOf(init);
    trace?.fetch.push({ method, url, body: scrub(body) });
    const sys = JSON.stringify(body?.messages?.[0]?.content ?? body?.systemInstruction ?? body?.preamble ?? '');
    if (sys.includes('content-safety CLASSIFIER') && !current?.classifierDown) {
        const verdict = { minor: false, cruelty: false, unrelated: false, confidence: 0, evidence: '', ...(current?.classifierVerdict || {}) };
        return json(200, { id: 'x', choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify(verdict) } }] });
    }
    const override = await current?.fetchOverride?.(url, body, init);
    if (override) return override;
    return json(500, { error: 'stubbed provider failure' });
}

function seededRandom(seed: number) {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const BASE_ENV: Record<string, string> = {
    NODE_ENV: 'test',
    OPENROUTER_API_KEY: 'test-openrouter',
    FAL_KEY: 'test-fal',
    MODELSLAB_API_KEY: 'test-modelslab',
    GEMINI_API_KEY: 'test-gemini',
    NEXT_PUBLIC_SITE_URL: 'https://zanmi.test',
    RUNPOD_API_KEY: 'test-runpod',
    SEGMIND_API_KEY: 'test-segmind',
    DEEPINFRA_API_KEY: 'test-deepinfra',
    CIVITAI_API_KEY: 'test-civitai',
    PRODIA_API_KEY: 'test-prodia',
};
const ENV_KEYS = [
    ...Object.keys(BASE_ENV), 'FAL_AI_KEY', 'NOVITA_API_KEY', 'COHERE_API_KEY', 'OPENAI_API_KEY', 'VENICE_API_KEY', 'SEGMIND_API_KEY',
    'DEEPINFRA_API_KEY', 'CIVITAI_API_KEY', 'PRODIA_API_KEY', 'RUNPOD_API_KEY', 'GOOGLE_AI_STUDIO_KEY', 'GOOGLE_API_KEY',
    'EXPLICIT_IMAGE_PROVIDER_ORDER', 'EXPLICIT_MODEL_HEDGE_AFTER_MS', 'USE_FAL_PULID', 'DATABASE_URL', 'NEXT_PUBLIC_APP_URL', 'NEXT_PUBLIC_BASE_URL',
    'HIVE_API_KEY', 'THORN_SAFER_API_KEY', 'MODELSLAB_CHAT_MODELS', 'OPENROUTER_CHAT_MODELS', 'CHAT_PROVIDER_ORDER',
];

/** Runs one generateCompanionImage call under the stubs and returns everything it did. */
export async function runScenario(
    generate: (prompt: string, ctx: any) => Promise<any>,
    scenario: Scenario,
    prompt: string,
    context: Row,
): Promise<Trace> {
    current = scenario;
    // The minor-safety classifier keeps a module-level cooldown after a failure; start every scenario clean.
    (await import('../../src/lib/image-safety')).resetClassifierCooldown();
    trace = { sql: [], fetch: [], logs: [], result: null };
    const saved: Record<string, string | undefined> = {};
    for (const k of ENV_KEYS) { saved[k] = process.env[k]; delete process.env[k]; }
    Object.assign(process.env, BASE_ENV, scenario.env || {});
    const realFetch = globalThis.fetch;
    const realRandom = Math.random;
    const realLog = console.log, realWarn = console.warn, realErr = console.error, realInfo = console.info;
    const capture = (...a: any[]) => { trace!.logs.push(a.map(x => (typeof x === 'string' ? x : x instanceof Error ? x.message : JSON.stringify(x))).join(' ')); };
    globalThis.fetch = fakeFetch as any;
    Math.random = seededRandom(42);
    console.log = capture; console.warn = capture; console.error = capture; console.info = capture;
    try {
        trace.result = await generate(prompt, { authUserOverride: { id: '11111111-1111-4111-8111-111111111111', email: scenario.user.email || 'user@example.test' }, ...context });
    } catch (e: any) {
        trace.result = { threw: e?.message || String(e) };
    } finally {
        globalThis.fetch = realFetch;
        Math.random = realRandom;
        console.log = realLog; console.warn = realWarn; console.error = realErr; console.info = realInfo;
        for (const k of ENV_KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
    }
    const t = trace;
    trace = null;
    current = null;
    t.result = scrub(t.result);
    t.logs = t.logs
        .filter(l => !l.startsWith('(node:'))
        .map(l => scrub(l).replace(/\b\d+(\.\d+)?\s?(ms|s)\b/g, '<n>$2'));
    return t;
}

/** Engine order the pipeline logged ("engine order: a > b > c"). */
export function engineOrder(t: Trace): string[] | null {
    const line = t.logs.find(l => l.includes('engine order: '));
    if (!line) return null;
    return line.split('engine order:')[1].split(' (')[0].trim().split(' > ').map(s => s.trim()).filter(Boolean);
}
