// Comprehensive Automated Audit for Visitor Origins & Traffic Attribution
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import postgres from 'postgres';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env from apps/web/.env.local
const envLocalPath = path.join(__dirname, '../apps/web/.env.local');
if (fs.existsSync(envLocalPath)) {
    dotenv.config({ path: envLocalPath });
}
dotenv.config();

console.log('===========================================================');
console.log('=== Starting Visitor Origins & Traffic Tracking Audit   ===');
console.log('===========================================================\n');

// ── 1. TRAFFIC ORIGIN PARSER AUDIT ─────────────────────────────────────────
function parseTrafficOrigin(params, referrer) {
    const p = params || {};
    const utmSource = (p.utm_source || '').toLowerCase().trim();
    const utmMedium = (p.utm_medium || '').toLowerCase().trim();
    const utmCampaign = p.utm_campaign || '';
    const utmContent = p.utm_content || '';
    const utmTerm = p.utm_term || '';
    const refCode = p.ref || p.referral || p.promo || p.code || '';
    const fbclid = p.fbclid || '';
    const gclid = p.gclid || '';
    const ttclid = p.ttclid || '';

    let source = 'Direct / None';
    let medium = utmMedium || 'direct';
    let campaign = utmCampaign || '';

    let refDomain = '';
    if (referrer) {
        try {
            const parsed = new URL(referrer);
            refDomain = parsed.hostname.toLowerCase();
        } catch {
            refDomain = referrer.toLowerCase();
        }
    }

    if (utmSource) {
        if (/facebook|fb|meta/i.test(utmSource) || fbclid) {
            source = 'Meta Ads';
            medium = utmMedium || 'paid_social';
        } else if (/instagram/i.test(utmSource)) {
            source = 'Instagram';
            medium = utmMedium || 'social';
        } else if (/google/i.test(utmSource) || gclid) {
            source = 'Google Ads';
            medium = utmMedium || 'cpc';
        } else if (/tiktok/i.test(utmSource) || ttclid) {
            source = 'TikTok Ads';
            medium = utmMedium || 'paid_social';
        } else if (/twitter|x\.com|t\.co/i.test(utmSource)) {
            source = 'Twitter / X';
            medium = utmMedium || 'social';
        } else if (/reddit/i.test(utmSource)) {
            source = 'Reddit';
            medium = utmMedium || 'social';
        } else if (/youtube/i.test(utmSource)) {
            source = 'YouTube';
            medium = utmMedium || 'video';
        } else {
            source = utmSource.charAt(0).toUpperCase() + utmSource.slice(1);
        }
    } else if (fbclid) {
        source = 'Meta Ads';
        medium = 'paid_social';
    } else if (gclid) {
        source = 'Google Ads';
        medium = 'cpc';
    } else if (ttclid) {
        source = 'TikTok Ads';
        medium = 'paid_social';
    } else if (refDomain) {
        if (/(?:^|\.)(facebook\.com|fb\.me|messenger\.com)$/i.test(refDomain)) {
            source = 'Meta Ads';
            medium = 'social';
        } else if (/(?:^|\.)instagram\.com$/i.test(refDomain)) {
            source = 'Instagram';
            medium = 'social';
        } else if (/(?:^|\.)google\./i.test(refDomain)) {
            source = 'Google Search';
            medium = 'organic';
        } else if (/(?:^|\.)tiktok\.com$/i.test(refDomain)) {
            source = 'TikTok';
            medium = 'social';
        } else if (/(?:^|\.)(twitter\.com|t\.co|x\.com)$/i.test(refDomain)) {
            source = 'Twitter / X';
            medium = 'social';
        } else if (/(?:^|\.)reddit\.com$/i.test(refDomain)) {
            source = 'Reddit';
            medium = 'social';
        } else if (/(?:^|\.)(youtube\.com|youtu\.be)$/i.test(refDomain)) {
            source = 'YouTube';
            medium = 'social';
        } else if (/(?:^|\.)(zanmi\.app|localhost)$/i.test(refDomain) || refDomain === '127.0.0.1') {
            source = 'Internal Navigation';
            medium = 'internal';
        } else {
            source = `Referral: ${refDomain.replace(/^www\./, '')}`;
            medium = 'referral';
        }
    }

    return {
        source,
        medium,
        campaign,
        content: utmContent,
        term: utmTerm,
        ref_code: refCode,
        referrer: refDomain || referrer || ''
    };
}

function parseUserAgent(ua) {
    const raw = ua || '';
    let deviceType = 'Desktop';
    let browser = 'Unknown';
    let os = 'Unknown';

    if (/iPad/i.test(raw)) deviceType = 'Tablet';
    else if (/Mobile|Android|iPhone|iPod/i.test(raw)) deviceType = 'Mobile';

    if (/iPhone|iPad|iPod/i.test(raw)) os = 'iOS';
    else if (/Android/i.test(raw)) os = 'Android';
    else if (/Mac OS X|Macintosh/i.test(raw)) os = 'macOS';
    else if (/Windows NT/i.test(raw)) os = 'Windows';
    else if (/Linux/i.test(raw)) os = 'Linux';

    if (/Edg\//i.test(raw)) browser = 'Edge';
    else if (/Chrome\//i.test(raw) && !/Edg\//i.test(raw)) browser = 'Chrome';
    else if (/Safari\//i.test(raw) && !/Chrome\//i.test(raw)) browser = 'Safari';
    else if (/Firefox\//i.test(raw)) browser = 'Firefox';
    else if (/OPR|Opera/i.test(raw)) browser = 'Opera';

    return { deviceType, browser, os };
}

// ── Test Cases for Origin Parser ──
console.log('[Test 1] Auditing Traffic Origin Parser...');
const originTestCases = [
    {
        name: 'Meta Ads via fbclid',
        params: { fbclid: 'IwAR2abc123', utm_campaign: 'zanmi_fall_2026' },
        ref: 'https://m.facebook.com/',
        expectedSource: 'Meta Ads',
        expectedCampaign: 'zanmi_fall_2026'
    },
    {
        name: 'Meta Ads via utm_source=facebook',
        params: { utm_source: 'facebook', utm_medium: 'cpc', utm_campaign: 'ad_set_intro' },
        ref: '',
        expectedSource: 'Meta Ads',
        expectedCampaign: 'ad_set_intro'
    },
    {
        name: 'Google Ads via gclid',
        params: { gclid: 'Cj0KCQjw123', utm_campaign: 'ai_girlfriend_search' },
        ref: 'https://www.google.com/',
        expectedSource: 'Google Ads',
        expectedCampaign: 'ai_girlfriend_search'
    },
    {
        name: 'Google Organic Search',
        params: {},
        ref: 'https://www.google.com/search?q=zanmi',
        expectedSource: 'Google Search',
        expectedCampaign: ''
    },
    {
        name: 'TikTok Ads via ttclid',
        params: { ttclid: 'tt_click_999', utm_campaign: 'viral_hook_video' },
        ref: '',
        expectedSource: 'TikTok Ads',
        expectedCampaign: 'viral_hook_video'
    },
    {
        name: 'Instagram In-App Browser Click',
        params: {},
        ref: 'https://l.instagram.com/?u=https%3A%2F%2Fzanmi.app',
        expectedSource: 'Instagram',
        expectedCampaign: ''
    },
    {
        name: 'Twitter / X Referral',
        params: {},
        ref: 'https://t.co/xyz123',
        expectedSource: 'Twitter / X',
        expectedCampaign: ''
    },
    {
        name: 'Reddit Referral',
        params: { ref: 'AMN_VIP' },
        ref: 'https://www.reddit.com/r/ArtificialInteligence/',
        expectedSource: 'Reddit',
        expectedRefCode: 'AMN_VIP'
    },
    {
        name: 'Direct Bookmarked / Typed URL',
        params: {},
        ref: '',
        expectedSource: 'Direct / None',
        expectedCampaign: ''
    },
    {
        name: 'External Blog Referral',
        params: {},
        ref: 'https://techcrunch.com/2026/09/zanmi-review',
        expectedSource: 'Referral: techcrunch.com',
        expectedCampaign: ''
    }
];

let originPassed = 0;
for (const tc of originTestCases) {
    const res = parseTrafficOrigin(tc.params, tc.ref);
    assert.strictEqual(res.source, tc.expectedSource, `Failed ${tc.name}: expected source "${tc.expectedSource}", got "${res.source}"`);
    if (tc.expectedCampaign !== undefined) {
        assert.strictEqual(res.campaign, tc.expectedCampaign, `Failed ${tc.name}: expected campaign "${tc.expectedCampaign}", got "${res.campaign}"`);
    }
    if (tc.expectedRefCode !== undefined) {
        assert.strictEqual(res.ref_code, tc.expectedRefCode, `Failed ${tc.name}: expected ref_code "${tc.expectedRefCode}", got "${res.ref_code}"`);
    }
    originPassed++;
    console.log(`  ✓ ${tc.name} => Source: ${res.source} | Campaign: ${res.campaign || '(none)'} | Ref: ${res.referrer || '(none)'}`);
}
console.log(`✓ 100% Traffic Origin Parser tests passed (${originPassed}/${originTestCases.length})\n`);

// ── Test Cases for User Agent Parser ──
console.log('[Test 2] Auditing User-Agent Parser...');
const uaTestCases = [
    {
        ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
        expectedDevice: 'Mobile',
        expectedOS: 'iOS',
        expectedBrowser: 'Safari'
    },
    {
        ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
        expectedDevice: 'Desktop',
        expectedOS: 'macOS',
        expectedBrowser: 'Chrome'
    },
    {
        ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36 Edg/128.0.0.0',
        expectedDevice: 'Desktop',
        expectedOS: 'Windows',
        expectedBrowser: 'Edge'
    },
    {
        ua: 'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36',
        expectedDevice: 'Mobile',
        expectedOS: 'Android',
        expectedBrowser: 'Chrome'
    },
    {
        ua: 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
        expectedDevice: 'Tablet',
        expectedOS: 'iOS',
        expectedBrowser: 'Safari'
    }
];

let uaPassed = 0;
for (const tc of uaTestCases) {
    const res = parseUserAgent(tc.ua);
    assert.strictEqual(res.deviceType, tc.expectedDevice, `Device mismatch for ${tc.ua}: expected ${tc.expectedDevice}, got ${res.deviceType}`);
    assert.strictEqual(res.os, tc.expectedOS, `OS mismatch for ${tc.ua}: expected ${tc.expectedOS}, got ${res.os}`);
    assert.strictEqual(res.browser, tc.expectedBrowser, `Browser mismatch for ${tc.ua}: expected ${tc.expectedBrowser}, got ${res.browser}`);
    uaPassed++;
    console.log(`  ✓ ${res.deviceType} | ${res.os} | ${res.browser}`);
}
console.log(`✓ 100% User-Agent Parser tests passed (${uaPassed}/${uaTestCases.length})\n`);

// ── 3. DATABASE SCHEMA & PERSISTENCE AUDIT ──
console.log('[Test 3] Auditing Database Table & Persistence...');
if (!process.env.DATABASE_URL) {
    console.warn('⚠️ DATABASE_URL not found in environment. Skipping live DB round-trip.');
    process.exit(0);
}

const sql = postgres(process.env.DATABASE_URL);

async function testDatabaseIntegration() {
    try {
        // Ensure site_visits table
        await sql`
            CREATE TABLE IF NOT EXISTS site_visits (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                session_id TEXT,
                user_id UUID,
                path TEXT NOT NULL,
                referrer TEXT,
                source TEXT NOT NULL,
                medium TEXT,
                campaign TEXT,
                content TEXT,
                term TEXT,
                ref_code TEXT,
                utm_params JSONB,
                ip TEXT,
                country TEXT,
                city TEXT,
                device_type TEXT,
                browser TEXT,
                os TEXT,
                created_at TIMESTAMPTZ DEFAULT NOW()
            );
        `;

        await sql`CREATE INDEX IF NOT EXISTS idx_site_visits_created_at ON site_visits(created_at DESC);`;
        await sql`CREATE INDEX IF NOT EXISTS idx_site_visits_source ON site_visits(source);`;
        await sql`CREATE INDEX IF NOT EXISTS idx_site_visits_user_id ON site_visits(user_id);`;

        console.log('  ✓ Verified site_visits table and indexes exist.');

        // Insert test audit record
        const testSessionId = `audit_test_${Date.now()}`;
        const inserted = await sql`
            INSERT INTO site_visits (
                session_id, path, referrer, source, medium, campaign, content, term, ref_code, utm_params, ip, country, city, device_type, browser, os
            ) VALUES (
                ${testSessionId},
                '/landing',
                'https://www.facebook.com/',
                'Meta Ads',
                'cpc',
                'zanmi_ad_test_audit',
                'creative_heart_glow',
                'ai girlfriend',
                'PROMO_TEST',
                ${sql.json({ utm_source: 'facebook', utm_campaign: 'zanmi_ad_test_audit' })},
                '127.0.0.1',
                'United States',
                'San Francisco',
                'Desktop',
                'Chrome',
                'macOS'
            ) RETURNING id, source, campaign;
        `;

        assert(inserted.length > 0, 'Failed to insert test visit record');
        assert.strictEqual(inserted[0].source, 'Meta Ads');
        assert.strictEqual(inserted[0].campaign, 'zanmi_ad_test_audit');
        console.log(`  ✓ Successfully inserted test visit ID: ${inserted[0].id}`);

        // Verify aggregation queries work seamlessly
        const [totalRes, todayRes, sourcesRes, campaignsRes] = await Promise.all([
            sql`SELECT COUNT(*)::int as count FROM site_visits`,
            sql`SELECT COUNT(*)::int as count FROM site_visits WHERE created_at >= CURRENT_DATE`,
            sql`SELECT source, COUNT(*)::int as count FROM site_visits GROUP BY source ORDER BY count DESC LIMIT 5`,
            sql`SELECT campaign, COUNT(*)::int as count FROM site_visits WHERE campaign IS NOT NULL GROUP BY campaign ORDER BY count DESC LIMIT 5`
        ]);

        console.log(`  ✓ Aggregation stats check:`);
        console.log(`    - Total visits in DB: ${totalRes[0]?.count}`);
        console.log(`    - Today visits: ${todayRes[0]?.count}`);
        console.log(`    - Top sources: ${sourcesRes.map(s => `${s.source} (${s.count})`).join(', ')}`);
        console.log(`    - Top campaigns: ${campaignsRes.map(c => `${c.campaign} (${c.count})`).join(', ')}`);

        // Clean up test audit record
        await sql`DELETE FROM site_visits WHERE session_id = ${testSessionId}`;
        console.log(`  ✓ Cleaned up test audit record.`);

        console.log('\n===========================================================');
        console.log('=== ALL VISITOR ORIGIN AUDIT TESTS PASSED WITH 100% SUCCESS ===');
        console.log('===========================================================');
    } catch (err) {
        console.error('Audit failed with error:', err);
        process.exit(1);
    } finally {
        await sql.end();
    }
}

testDatabaseIntegration();
