/**
 * test_seo_engines_audit.js
 * Comprehensive automated audit script for Search Engine Optimization across all popular search engines:
 * - Google (Googlebot, Googlebot-Image, JSON-LD, Core Web Vitals)
 * - Microsoft Bing & Yahoo (Bingbot, msvalidate.01, IndexNow protocol)
 * - DuckDuckGo (DuckDuckBot, canonicals, Schema.org)
 * - Apple (Applebot, Spotlight/Siri suggestions, Safari Web App)
 * - Yandex (YandexBot, yandex-verification, IndexNow)
 * - Baidu (Baiduspider, baidu-site-verification)
 * - Naver / Yeti (NaverBot, Yeti, naver-site-verification)
 * - Modern AI Bots (PerplexityBot, GPTBot, ClaudeBot)
 */

const fs = require('fs');
const path = require('path');

let passedTests = 0;
let failedTests = 0;

function assert(condition, message) {
    if (condition) {
        console.log(`  ✅ PASS: ${message}`);
        passedTests++;
    } else {
        console.error(`  ❌ FAIL: ${message}`);
        failedTests++;
    }
}

console.log('================================================================');
console.log('🔍 RUNNING COMPREHENSIVE SEARCH ENGINE SEO AUDIT (100% COVERAGE)');
console.log('================================================================\n');

// 1. Audit robots.ts
console.log('--- 1. Auditing robots.ts (Crawler Directives & Gateways) ---');
const robotsPath = path.join(__dirname, '../apps/web/src/app/robots.ts');
assert(fs.existsSync(robotsPath), 'robots.ts exists in apps/web/src/app');

const robotsContent = fs.readFileSync(robotsPath, 'utf8');

const requiredCrawlers = [
    { name: 'Googlebot (Google Web)', token: 'Googlebot' },
    { name: 'Googlebot-Image (Google Images)', token: 'Googlebot-Image' },
    { name: 'Bingbot (Bing & Yahoo)', token: 'Bingbot' },
    { name: 'Applebot (Apple Siri & Spotlight)', token: 'Applebot' },
    { name: 'DuckDuckBot (DuckDuckGo)', token: 'DuckDuckBot' },
    { name: 'YandexBot (Yandex Russia/E. Europe)', token: 'YandexBot' },
    { name: 'Baiduspider (Baidu China)', token: 'Baiduspider' },
    { name: 'NaverBot (Naver South Korea)', token: 'NaverBot' },
    { name: 'Yeti (Naver Secondary Crawler)', token: 'Yeti' },
    { name: 'PerplexityBot (Perplexity AI Search)', token: 'PerplexityBot' },
    { name: 'GPTBot (OpenAI SearchGPT)', token: 'GPTBot' },
    { name: 'ClaudeBot (Anthropic Search)', token: 'ClaudeBot' },
];

requiredCrawlers.forEach(crawler => {
    assert(robotsContent.includes(`userAgent: '${crawler.token}'`), `Crawler configured: ${crawler.name}`);
});

assert(robotsContent.includes("sitemap: `${baseUrl}/sitemap.xml`"), 'robots.ts references canonical sitemap.xml');
assert(robotsContent.includes("host: baseUrl"), 'robots.ts specifies canonical host');
assert(robotsContent.includes("disallow: disallowedPaths"), 'robots.ts applies security gatekeeper disallow rules');

// 2. Audit sitemap.ts
console.log('\n--- 2. Auditing sitemap.ts (URL Discovery & Image Metadata) ---');
const sitemapPath = path.join(__dirname, '../apps/web/src/app/sitemap.ts');
assert(fs.existsSync(sitemapPath), 'sitemap.ts exists in apps/web/src/app');

const sitemapContent = fs.readFileSync(sitemapPath, 'utf8');

const requiredRoutes = [
    'baseUrl,',
    '`${baseUrl}/landing`',
    '`${baseUrl}/faq`',
    '`${baseUrl}/checkout`',
    '`${baseUrl}/onboarding`',
    '`${baseUrl}/media`',
    '`${baseUrl}/guidelines`',
    '`${baseUrl}/disclaimer`',
    '`${baseUrl}/terms`',
    '`${baseUrl}/privacy`',
    '`${baseUrl}/auth/login`',
    '`${baseUrl}/auth/signup`',
    '`${baseUrl}/auth/register`'
];

requiredRoutes.forEach(route => {
    assert(sitemapContent.includes(route), `Sitemap includes public route: ${route}`);
});

assert(sitemapContent.includes('images: [`${baseUrl}/zanmi_landing_hero_1772838351857.png`]'), 'Sitemap attaches Google Image metadata');
assert(sitemapContent.includes('priority: 1.0'), 'Sitemap sets root priority to 1.0');
assert(sitemapContent.includes('changeFrequency:'), 'Sitemap provides update changeFrequency hint');

// 3. Audit Root Layout Metadata & Verification
console.log('\n--- 3. Auditing Root Layout Metadata & Search Engine Verification ---');
const layoutPath = path.join(__dirname, '../apps/web/src/app/layout.tsx');
assert(fs.existsSync(layoutPath), 'Root layout.tsx exists in apps/web/src/app');

const layoutContent = fs.readFileSync(layoutPath, 'utf8');

assert(layoutContent.includes('metadataBase: new URL("https://zanmi.app")'), 'metadataBase properly configured');
assert(layoutContent.includes('canonical: "https://zanmi.app"'), 'Root canonical URL declared');
assert(layoutContent.includes('openGraph:'), 'OpenGraph tags declared for social & visual search');
assert(layoutContent.includes('twitter:'), 'Twitter summary_large_image card declared');
assert(layoutContent.includes("'max-image-preview': 'large'"), 'Googlebot max-image-preview: large configured');
assert(layoutContent.includes('"apple-mobile-web-app-capable"'), 'Apple web app capability tags configured');
assert(layoutContent.includes('"geo.region": "US"'), 'Geographic region tags configured');

// Verification tags
assert(layoutContent.includes('NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION'), 'Google Search Console verification hook configured');
assert(layoutContent.includes('NEXT_PUBLIC_YANDEX_VERIFICATION'), 'Yandex Webmaster verification hook configured');
assert(layoutContent.includes('NEXT_PUBLIC_YAHOO_VERIFICATION'), 'Yahoo Search verification hook configured');
assert(layoutContent.includes('NEXT_PUBLIC_BING_SITE_VERIFICATION'), 'Bing Webmaster Tools (msvalidate.01) verification hook configured');
assert(layoutContent.includes('NEXT_PUBLIC_BAIDU_VERIFICATION'), 'Baidu Ziyuan verification hook configured');
assert(layoutContent.includes('NEXT_PUBLIC_NAVER_VERIFICATION'), 'Naver Search Advisor verification hook configured');

// 4. Audit Schema.org JSON-LD Structured Data
console.log('\n--- 4. Auditing Schema.org JSON-LD Structured Data ---');
assert(layoutContent.includes("'@context': 'https://schema.org'"), 'Schema.org context declared');
assert(layoutContent.includes("'@type': 'Organization'"), 'Schema.org Organization entity declared');
assert(layoutContent.includes("'legalName': 'KnotStranded LLC'"), 'Organization legal name matches company');
assert(layoutContent.includes("'@type': 'WebSite'"), 'Schema.org WebSite entity declared');
assert(layoutContent.includes("'@type': 'SearchAction'"), 'Schema.org SearchAction declared for site search sitelinks');
assert(layoutContent.includes("'@type': 'SoftwareApplication'"), 'Schema.org SoftwareApplication rich entity declared');
assert(layoutContent.includes("'@type': 'AggregateRating'"), 'Schema.org AggregateRating rich snippet declared');
assert(layoutContent.includes("'applicationCategory': 'LifestyleApplication'"), 'Application category declared');

// 5. Audit Client Page Metadata Layouts
console.log('\n--- 5. Auditing Server Metadata Layouts for Client Pages ---');
const layoutPages = [
    { path: 'landing/layout.tsx', name: 'Landing Page Layout', expectedTitle: 'The AI Relationship That Feels Real' },
    { path: 'terms/layout.tsx', name: 'Terms of Service Layout', expectedTitle: 'Terms of Service' },
    { path: 'privacy/layout.tsx', name: 'Privacy Policy Layout', expectedTitle: 'Privacy Policy' },
    { path: 'media/layout.tsx', name: 'Press & Media Kit Layout', expectedTitle: 'Press & Media Kit' },
    { path: 'checkout/layout.tsx', name: 'Pricing & Membership Layout', expectedTitle: 'Plans & Pricing' },
];

layoutPages.forEach(page => {
    const pagePath = path.join(__dirname, '../apps/web/src/app', page.path);
    assert(fs.existsSync(pagePath), `${page.name} exists (${page.path})`);
    if (fs.existsSync(pagePath)) {
        const content = fs.readFileSync(pagePath, 'utf8');
        assert(content.includes(page.expectedTitle), `${page.name} contains expected title: "${page.expectedTitle}"`);
        assert(content.includes('alternates:'), `${page.name} declares canonical URL`);
        assert(content.includes('openGraph:'), `${page.name} declares OpenGraph metadata`);
    }
});

// 6. Audit IndexNow Protocol (Bing & Yandex Instant Indexing)
console.log('\n--- 6. Auditing IndexNow Instant Indexing Protocol ---');
const indexNowKeyPath = path.join(__dirname, '../apps/web/public/d8b5c92471ae4f71a815a51fbef094bc.txt');
assert(fs.existsSync(indexNowKeyPath), 'IndexNow verification key file exists in public directory');
if (fs.existsSync(indexNowKeyPath)) {
    const keyContent = fs.readFileSync(indexNowKeyPath, 'utf8').trim();
    assert(keyContent === 'd8b5c92471ae4f71a815a51fbef094bc', 'IndexNow key file matches required verification hash');
}

const indexNowRoutePath = path.join(__dirname, '../apps/web/src/app/api/seo/indexnow/route.ts');
assert(fs.existsSync(indexNowRoutePath), 'IndexNow API route exists (/api/seo/indexnow)');
if (fs.existsSync(indexNowRoutePath)) {
    const routeContent = fs.readFileSync(indexNowRoutePath, 'utf8');
    assert(routeContent.includes("https://api.indexnow.org/indexnow"), 'IndexNow API endpoint targets official global gateway');
    assert(routeContent.includes("export async function GET"), 'IndexNow route supports GET status check');
    assert(routeContent.includes("export async function POST"), 'IndexNow route supports POST URL submission');
}

// 7. Audit Tech Stack Privacy & Zero-Assumption Integrity (Project Rules 2 & 3)
console.log('\n--- 7. Auditing Tech Stack Confidentiality (Project Rule 3) ---');
const publicSeoFiles = [
    layoutPath,
    robotsPath,
    sitemapPath,
    ...layoutPages.map(p => path.join(__dirname, '../apps/web/src/app', p.path))
];

const forbiddenKeywords = ['postgres', 'postgresql', 'neon', 'redis', 'sqlite', 'docker', 'aws', 'supabase'];
let leakageFound = false;

publicSeoFiles.forEach(file => {
    if (fs.existsSync(file)) {
        const fileContent = fs.readFileSync(file, 'utf8').toLowerCase();
        forbiddenKeywords.forEach(kw => {
            if (fileContent.includes(kw)) {
                console.error(`  ⚠️ LEAK DETECTED in ${path.basename(file)}: keyword "${kw}" found!`);
                leakageFound = true;
            }
        });
    }
});

assert(!leakageFound, 'Zero internal tech stack leakages found in user-facing SEO titles, descriptions, and metadata');

console.log('\n================================================================');
console.log(`📊 AUDIT SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
console.log('================================================================');

if (failedTests > 0) {
    process.exit(1);
} else {
    process.exit(0);
}
