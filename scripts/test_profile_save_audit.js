/**
 * test_profile_save_audit.js
 * Comprehensive automated audit script for Profile Save Resilience:
 * - Direct REST API route (/api/user/profile) immune to Server Action ID hash mismatches
 * - Authoritative DB updater service (user-profile.ts)
 * - Resilient client layer (user-profile-client.ts) with REST-first + Server Action fallback
 * - Client component integrations (ProfileEditorModal.tsx, SelfieReferenceManager.tsx)
 * - Immediate store synchronization (useOnboardingStore, useUserStore)
 * - Tech stack confidentiality preservation (Rule 3)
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
console.log('🔍 RUNNING COMPREHENSIVE PROFILE SAVE RESILIENCE AUDIT');
console.log('================================================================\n');

// 1. Audit user-profile.ts service
console.log('--- 1. Auditing User Profile Service (user-profile.ts) ---');
const servicePath = path.join(__dirname, '../apps/web/src/lib/user-profile.ts');
assert(fs.existsSync(servicePath), 'user-profile.ts exists');
const serviceContent = fs.readFileSync(servicePath, 'utf8');
assert(serviceContent.includes('export async function executeUserProfileUpdate'), 'Exports executeUserProfileUpdate');
assert(serviceContent.includes("updateTable('users'"), 'Updates users table in database');
assert(serviceContent.includes('processAndSaveUserSelfie'), 'Triggers background selfie processing when selfie_image provided');

// 2. Audit API Routes (/api/user/profile & /api/profile)
console.log('\n--- 2. Auditing REST API Routes ---');
const userRoutePath = path.join(__dirname, '../apps/web/src/app/api/user/profile/route.ts');
assert(fs.existsSync(userRoutePath), '/api/user/profile/route.ts exists');
const userRouteContent = fs.readFileSync(userRoutePath, 'utf8');
assert(userRouteContent.includes('getAuthUser'), 'Authenticates with getAuthUser');
assert(userRouteContent.includes('executeUserProfileUpdate'), 'Calls authoritative executeUserProfileUpdate');
assert(userRouteContent.includes("dynamic = 'force-dynamic'"), 'Route is force-dynamic');

const aliasRoutePath = path.join(__dirname, '../apps/web/src/app/api/profile/route.ts');
assert(fs.existsSync(aliasRoutePath), '/api/profile/route.ts alias exists');
const aliasContent = fs.readFileSync(aliasRoutePath, 'utf8');
assert(aliasContent.includes('@/app/api/user/profile/route'), 'Delegates to /api/user/profile');

// 3. Audit Resilient Client Helper (user-profile-client.ts)
console.log('\n--- 3. Auditing Resilient Client Helper (user-profile-client.ts) ---');
const clientHelperPath = path.join(__dirname, '../apps/web/src/lib/user-profile-client.ts');
assert(fs.existsSync(clientHelperPath), 'user-profile-client.ts exists');
const clientHelperContent = fs.readFileSync(clientHelperPath, 'utf8');
assert(clientHelperContent.includes("fetch('/api/user/profile'"), 'Primary attempt uses REST API endpoint');
assert(clientHelperContent.includes('updateUserProfile'), 'Provides fallback to server action if REST fails');
assert(clientHelperContent.includes('Server Action') && clientHelperContent.includes('was not found'), 'Gracefully intercepts server action hash mismatch errors');

// 4. Audit ProfileEditorModal Integration
console.log('\n--- 4. Auditing ProfileEditorModal.tsx ---');
const modalPath = path.join(__dirname, '../apps/web/src/components/profile/ProfileEditorModal.tsx');
assert(fs.existsSync(modalPath), 'ProfileEditorModal.tsx exists');
const modalContent = fs.readFileSync(modalPath, 'utf8');
assert(modalContent.includes('saveUserProfile'), 'Uses resilient saveUserProfile helper');
assert(!modalContent.includes("import { updateUserProfile } from '@/actions/relationship'"), 'No longer directly imports flaky Server Action');
assert(modalContent.includes('useOnboardingStore.getState().updateData'), 'Instantly updates client onboarding store on save');
assert(modalContent.includes('useUserStore.getState().syncAbundance'), 'Syncs user abundance on save');

// 5. Audit SelfieReferenceManager Integration
console.log('\n--- 5. Auditing SelfieReferenceManager.tsx ---');
const selfieManagerPath = path.join(__dirname, '../apps/web/src/components/settings/SelfieReferenceManager.tsx');
assert(fs.existsSync(selfieManagerPath), 'SelfieReferenceManager.tsx exists');
const selfieContent = fs.readFileSync(selfieManagerPath, 'utf8');
assert(selfieContent.includes('saveUserProfile'), 'Uses resilient saveUserProfile helper');
assert(!selfieContent.includes("import { updateUserProfile } from '@/actions/relationship'"), 'No longer directly imports flaky Server Action');

// 6. Audit relationship.ts Server Action Delegation
console.log('\n--- 6. Auditing actions/relationship.ts ---');
const relActionPath = path.join(__dirname, '../apps/web/src/actions/relationship.ts');
const relContent = fs.readFileSync(relActionPath, 'utf8');
assert(relContent.includes('executeUserProfileUpdate'), 'updateUserProfile delegates to shared executeUserProfileUpdate');

// 7. Confidentiality Audit (Project Rule 3)
console.log('\n--- 7. Auditing Tech Stack Confidentiality (Rule 3) ---');
const prohibitedWords = ['postgresql', 'postgres', 'sqlite', 'neon database', 'redis'];
prohibitedWords.forEach(word => {
    const inModal = modalContent.toLowerCase().includes(word);
    assert(!inModal, `No mention of "${word}" in ProfileEditorModal.tsx`);
    const inClient = clientHelperContent.toLowerCase().includes(word);
    assert(!inClient, `No mention of "${word}" in user-profile-client.ts`);
});

console.log('\n================================================================');
console.log(`AUDIT RESULTS: ${passedTests} passed, ${failedTests} failed.`);
console.log('================================================================');

if (failedTests > 0) {
    process.exit(1);
} else {
    process.exit(0);
}
