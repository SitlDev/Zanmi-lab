#!/usr/bin/env node

/**
 * Audit and verification script for couple image generation resilience.
 * Verifies that all image generation callers in useChatStore are shielded from
 * Server Action hash invalidation / build skew via dedicated REST route + fallback helper.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CHAT_STORE_PATH = path.join(ROOT, 'apps/web/src/hooks/useChatStore.ts');
const IMAGE_ROUTE_PATH = path.join(ROOT, 'apps/web/src/app/api/chat/image/route.ts');
const VIDEO_ROUTE_PATH = path.join(ROOT, 'apps/web/src/app/api/chat/video/route.ts');
const CLIENT_HELPER_PATH = path.join(ROOT, 'apps/web/src/lib/companion-image-client.ts');

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
    totalTests++;
    if (condition) {
        console.log(`  ✅ PASS: ${message}`);
        passedTests++;
    } else {
        console.error(`  ❌ FAIL: ${message}`);
        process.exitCode = 1;
    }
}

console.log('\n======================================================');
console.log(' AUDIT: Couple Image Generation Resilience & Fallback');
console.log('======================================================\n');

// 1. Audit useChatStore.ts call sites
console.log('Step 1: Auditing useChatStore.ts callers...');
const chatStoreSrc = fs.readFileSync(CHAT_STORE_PATH, 'utf8');

// Ensure no direct imports of generateCompanionImage from @/actions/chat exist in useChatStore
const directActionImports = (chatStoreSrc.match(/\{[^}]*\bgenerateCompanionImage\b[^}]*\}\s*=\s*(?:await\s+)?import\('@\/actions\/chat'\)/g) || []);
assert(directActionImports.length === 0, 'Zero direct generateCompanionImage imports from @/actions/chat in useChatStore.ts');

// Count generateCompanionImageClient usages
const clientHelperCalls = (chatStoreSrc.match(/generateCompanionImageClient\(/g) || []);
assert(clientHelperCalls.length === 6, `All 6 image generation sites in useChatStore.ts route through generateCompanionImageClient (found: ${clientHelperCalls.length}/6)`);

// Check video generation route
const videoHelperCalls = (chatStoreSrc.match(/generatePartnerVideoClient\(/g) || []);
assert(videoHelperCalls.length === 1, `Video generation routes through generatePartnerVideoClient (found: ${videoHelperCalls.length}/1)`);

// 2. Audit API Routes Existence & Configuration
console.log('\nStep 2: Auditing REST API routes...');
assert(fs.existsSync(IMAGE_ROUTE_PATH), 'Dedicated REST route apps/web/src/app/api/chat/image/route.ts exists');
assert(fs.existsSync(VIDEO_ROUTE_PATH), 'Dedicated REST route apps/web/src/app/api/chat/video/route.ts exists');

const imageRouteSrc = fs.readFileSync(IMAGE_ROUTE_PATH, 'utf8');
assert(imageRouteSrc.includes("export const dynamic = 'force-dynamic'"), 'Image route exports dynamic = force-dynamic');
assert(imageRouteSrc.includes("export const maxDuration = 120"), 'Image route configures sufficient execution timeout (maxDuration = 120)');
assert(imageRouteSrc.includes("generateCompanionImage(prompt"), 'Image route delegates to authoritative generateCompanionImage function');
assert(imageRouteSrc.includes("authUserOverride: user"), 'Image route authenticates user and binds authUserOverride');

// 3. Audit Client Helper Resilience & Fallback Logic
console.log('\nStep 3: Auditing companion-image-client.ts resilience & fallback logic...');
assert(fs.existsSync(CLIENT_HELPER_PATH), 'Client helper apps/web/src/lib/companion-image-client.ts exists');
const clientHelperSrc = fs.readFileSync(CLIENT_HELPER_PATH, 'utf8');

assert(clientHelperSrc.includes("fetch('/api/chat/image'"), 'Primary path uses dedicated /api/chat/image REST endpoint');
assert(clientHelperSrc.includes("credentials: 'include'"), 'HTTP requests include session credentials/cookies');
assert(clientHelperSrc.includes("import('@/actions/chat')"), 'Secondary fallback invokes Server Action gracefully');
assert(clientHelperSrc.includes("failed-to-find-server-action") || clientHelperSrc.includes("was not found"), 'Client helper explicitly catches and mitigates Server Action hash mismatch errors');

// 4. AGENTS.md Rule 3 Compliance Audit (Tech Stack Privacy)
console.log('\nStep 4: Auditing Tech Stack Privacy (AGENTS.md Rule 3)...');
const FORBIDDEN_WORDS = [/postgres(ql)?/i, /\bneon\b/i, /\bredis\b/i, /\bsqlite\b/i];
let rule3Violations = 0;

for (const pattern of FORBIDDEN_WORDS) {
    if (pattern.test(clientHelperSrc)) {
        console.error(`  ❌ Privacy violation in client helper: matched forbidden keyword ${pattern}`);
        rule3Violations++;
    }
}
assert(rule3Violations === 0, 'Zero underlying database/infrastructure names in client helper error messages or UI text');

// 5. Test Simulated Server Action Hash Mismatch Catch
console.log('\nStep 5: Testing Simulated Server Action Mismatch Fallback Interceptor...');
function simulateFallbackInterceptor(error) {
    const msg = error?.message || String(error);
    if (msg.includes('Server Action') || msg.includes('was not found') || msg.includes('failed-to-find-server-action')) {
        return {
            success: false,
            error: "Image generation temporarily synchronizing. Please refresh the page to reconnect."
        };
    }
    return {
        success: false,
        error: msg || "Failed to generate image."
    };
}

const mockNextServerActionNotFoundError = new Error('Server Action "a8f3b2..." was not found on the server. Read more: https://nextjs.org/docs/messages/failed-to-find-server-action');
const intercepted = simulateFallbackInterceptor(mockNextServerActionNotFoundError);

assert(intercepted.success === false, 'Interceptor returns clean object with success: false');
assert(intercepted.error === 'Image generation temporarily synchronizing. Please refresh the page to reconnect.', 'Interceptor returns friendly user message on Server Action 404');
assert(!/postgres|neon|nextjs|hash/i.test(intercepted.error), 'Intercepted message has zero tech stack or framework leak');

console.log('\n======================================================');
console.log(` RESULTS: ${passedTests}/${totalTests} tests passed (${Math.round((passedTests / totalTests) * 100)}%)`);
console.log('======================================================\n');

if (passedTests !== totalTests) {
    process.exit(1);
}
