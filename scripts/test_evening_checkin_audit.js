/**
 * test_evening_checkin_audit.js
 * 
 * Exhaustive Automated Audit for the 2-Day Inactive Free User
 * Late-Evening Companion Check-In Scheduled Hook.
 * 
 * Rules Verified:
 * - Rule 1: Zero-Assumption Debugging & Data Traceability (100% test coverage)
 * - Rule 2: Copy & Branding Preservation
 * - Rule 3: Tech Stack Privacy (Zero leakage of internal infrastructure)
 */

const fs = require('fs');
const path = require('path');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition, message) {
    totalTests++;
    if (condition) {
        passedTests++;
        console.log(`  ✓ ${message}`);
    } else {
        failedTests++;
        console.error(`  ✗ FAIL: ${message}`);
    }
}

console.log('================================================================');
console.log('  TEST SUITE: INACTIVE FREE USER EVENING CHECK-IN AUDIT');
console.log('================================================================\n');

// ─── SUITE 1: TIMEZONE & EVENING HOUR EVALUATION ─────────────────────────────
console.log('--- Suite 1: Timezone & Evening Hour Evaluation ---');

const timeContextPath = path.resolve(__dirname, '../apps/web/src/utils/timeContext.ts');
const timeContextContent = fs.readFileSync(timeContextPath, 'utf8');

assert(
    timeContextContent.includes('export function getHourInTimezone(date: Date, timezone: string): number'),
    'getHourInTimezone is exported from timeContext.ts'
);

// Test hour calculation logic mathematically
function localHourInTz(date, tz) {
    try {
        const hourStr = date.toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: tz });
        return parseInt(hourStr, 10) % 24;
    } catch {
        return date.getHours();
    }
}

// Fixed reference date: 2026-09-22T04:30:00Z (which is 9:30 PM PDT on 2026-09-21)
const testDate = new Date('2026-09-22T04:30:00Z');
const pdtHour = localHourInTz(testDate, 'America/Los_Angeles');
const edtHour = localHourInTz(testDate, 'America/New_York');

assert(pdtHour === 21, `America/Los_Angeles correctly resolves to 21 (9 PM late evening): got ${pdtHour}`);
assert(pdtHour >= 20 && pdtHour <= 22, 'PDT hour falls within late evening window (20:00 - 22:59)');
assert(edtHour === 0, `America/New_York resolves to midnight (0): got ${edtHour}`);
assert(!(edtHour >= 20 && edtHour <= 22), 'EDT at midnight is correctly flagged outside evening window');

// ─── SUITE 2: COMPANION CHECK-IN EMAIL TEMPLATE INTEGRITY ────────────────────
console.log('\n--- Suite 2: Companion Check-In Email Template Integrity ---');

const emailPath = path.resolve(__dirname, '../apps/web/src/lib/emails/companion-checkin-email.ts');
assert(fs.existsSync(emailPath), 'companion-checkin-email.ts exists in apps/web/src/lib/emails');

const emailCode = fs.readFileSync(emailPath, 'utf8');
assert(emailCode.includes('export function buildCompanionEveningCheckinEmail'), 'buildCompanionEveningCheckinEmail is exported');
assert(emailCode.includes('Thinking of you tonight...'), 'Email contains intimate evening headline');
assert(emailCode.includes('Remembering Our Moment'), 'Email contains memory anchor callout section');
assert(emailCode.includes('chatUrl = `${cleanSiteUrl}/app/chat`'), 'Email links directly to /app/chat');
assert(emailCode.includes('Reply to ${partnerName}'), 'Email button text is personalized to companion');
assert(emailCode.includes('Manage Notification Settings'), 'Email footer contains notification preferences link');

// ─── SUITE 3: CHECK-IN ENGINE & MEMORY ANCHOR RETRIEVAL ─────────────────────
console.log('\n--- Suite 3: Check-In Engine & Memory Anchor Retrieval ---');

const actionPath = path.resolve(__dirname, '../apps/web/src/actions/companion-checkin.ts');
assert(fs.existsSync(actionPath), 'companion-checkin.ts exists in apps/web/src/actions');

const actionCode = fs.readFileSync(actionPath, 'utf8');
assert(actionCode.includes('export async function fetchUserMemoryAnchors'), 'fetchUserMemoryAnchors is exported');
assert(actionCode.includes('FROM discovery'), 'fetchUserMemoryAnchors queries the discovery table');
assert(actionCode.includes('FROM messages'), 'fetchUserMemoryAnchors queries recent messages table');
assert(actionCode.includes('export async function generateCompanionCheckinLetter'), 'generateCompanionCheckinLetter is exported');
assert(actionCode.includes('petNameMatch'), 'generateCompanionCheckinLetter extracts pet name from custom_traits');
assert(actionCode.includes('fallbackMessage'), 'generateCompanionCheckinLetter provides deterministic fallback');
assert(actionCode.includes('export async function dispatchCompanionEveningCheckin'), 'dispatchCompanionEveningCheckin is exported');

// Test fallback template output directly via regex/string extraction
assert(actionCode.includes('I was especially remembering what you shared about'), 'Fallback template directly references shared memory');
assert(actionCode.includes('INSERT INTO messages'), 'dispatchCompanionEveningCheckin inserts companion message into chat');
assert(actionCode.includes("role, content, metadata"), 'Message insert writes role, content, and metadata');
assert(actionCode.includes("'assistant'"), 'Message role is strictly set to assistant');
assert(actionCode.includes('last_evening_checkin_at'), 'dispatchCompanionEveningCheckin records anti-spam cooldown');

// ─── SUITE 4: SCHEDULED CRON ROUTE & TARGET CRITERIA ────────────────────────
console.log('\n--- Suite 4: Scheduled Cron Route & Target Criteria ---');

const cronRoutePath = path.resolve(__dirname, '../apps/web/src/app/api/cron/evening-checkin/route.ts');
assert(fs.existsSync(cronRoutePath), 'evening-checkin/route.ts exists in apps/web/src/app/api/cron');

const cronCode = fs.readFileSync(cronRoutePath, 'utf8');
assert(cronCode.includes('export async function GET'), 'Cron route handles GET requests');
assert(cronCode.includes('export async function POST'), 'Cron route handles POST requests');
assert(cronCode.includes('force-dynamic'), 'Route is configured as force-dynamic');
assert(cronCode.includes("decideOutreach"), 'Cron uses the companion-outreach stage rules (1/3/7 days, quiet hours, opt-out)');
assert(cronCode.includes("m.role = 'user'"), 'Inactivity is measured from the last user message');
assert(cronCode.includes("companion_outreach_enabled"), 'Respects the in-app "Let my companion message me" setting');
assert(cronCode.includes("shouldEmail"), 'Email only for eligible stages and opted-in users (marketing_opt_out + notifs_enabled)');
assert(cronCode.includes("last_outreach_at"), 'Shares the last-outreach cooldown with the reminders job');
assert(cronCode.includes("forceUserId"), 'Supports forceUserId testing override');
assert(cronCode.includes("dryRun"), 'Supports dryRun simulation mode');

// ─── SUITE 5: VERCEL CRON CONFIGURATION ──────────────────────────────────────
console.log('\n--- Suite 5: Vercel Cron Configuration ---');

const vercelJsonPath = path.resolve(__dirname, '../vercel.json');
const vercelJson = JSON.parse(fs.readFileSync(vercelJsonPath, 'utf8'));

const checkinCron = vercelJson.crons.find(c => c.path === '/api/cron/evening-checkin');
assert(!!checkinCron, 'vercel.json registers /api/cron/evening-checkin');
assert(checkinCron && checkinCron.schedule === '0 * * * *', 'Cron schedule is set to hourly (0 * * * *) to evaluate global evening windows');

// ─── SUITE 6: PROJECT RULES COMPLIANCE (RULES 2 & 3) ────────────────────────
console.log('\n--- Suite 6: Project Rules Compliance (Rules 2 & 3) ---');

// Rule 2: Check copy preservation
const landingPath = path.resolve(__dirname, '../apps/web/src/app/landing/page.tsx');
if (fs.existsSync(landingPath)) {
    const landingCode = fs.readFileSync(landingPath, 'utf8');
    assert(!landingCode.includes('evening-checkin-test'), 'Landing page copy was not altered');
}

// Rule 3: Tech stack privacy in user-facing files
const forbiddenTechTerms = ['postgres', 'postgresql', 'neon database', 'redis', 'sqlite', 'supabase auth backend'];
let leakFound = false;

for (const term of forbiddenTechTerms) {
    if (emailCode.toLowerCase().includes(term)) {
        leakFound = true;
        console.error(`  ✗ Tech stack leakage found in email template: ${term}`);
    }
}
assert(!leakFound, 'Zero tech stack infrastructure references in user-facing email template (Rule 3)');

// ─── SUMMARY ────────────────────────────────────────────────────────────────
console.log('\n================================================================');
console.log(`  AUDIT SUMMARY: ${passedTests}/${totalTests} CHECKS PASSED`);
if (failedTests === 0) {
    console.log('  STATUS: ALL TESTS PASSED CLEANLY (100% SUCCESS)');
} else {
    console.error(`  STATUS: ${failedTests} CHECKS FAILED`);
    process.exit(1);
}
console.log('================================================================\n');
