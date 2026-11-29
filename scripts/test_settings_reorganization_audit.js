/**
 * test_settings_reorganization_audit.js
 * Comprehensive automated audit script for Settings & Features Reorganization:
 * - 7 Categorized Accordion Sections with explicit + and - expansion indicators
 * - Interactive ON/OFF Toggle Switches for binary features
 * - Store state & database persistence synchronization
 * - Codebase cleanup (dead CallScreen removal from chat)
 * - Tech stack confidentiality (Project Rule 3)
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
console.log('🔍 RUNNING COMPREHENSIVE SETTINGS REORGANIZATION AUDIT');
console.log('================================================================\n');

// 1. Audit SettingsView.tsx File & Categories
console.log('--- 1. Auditing SettingsView.tsx & Accordion Categories ---');
const settingsViewPath = path.join(__dirname, '../apps/web/src/components/settings/SettingsView.tsx');
assert(fs.existsSync(settingsViewPath), 'SettingsView.tsx exists');

const settingsContent = fs.readFileSync(settingsViewPath, 'utf8');

const expectedCategories = [
    { id: 'plan', title: 'Plan & Membership' },
    { id: 'voice', title: 'Voice, Audio & Soundscapes' },
    { id: 'personality', title: 'Personality & Dynamics' },
    { id: 'appearance', title: 'Appearance, Themes & Avatars' },
    { id: 'haptics', title: 'Hardware & Haptics Sync' },
    { id: 'integrations', title: 'Integrations & Character Cards' },
    { id: 'privacy', title: 'Privacy, Security & Data Vault' },
];

expectedCategories.forEach(cat => {
    assert(settingsContent.includes(`id="${cat.id}"`), `Category ID configured: "${cat.id}"`);
    assert(settingsContent.includes(`title="${cat.title}"`), `Category title rendered: "${cat.title}"`);
});

// 2. Audit + and - Expansion Indicators
console.log('\n--- 2. Auditing + and - Expansion Indicators & Controls ---');
assert(settingsContent.includes('span className="text-base leading-none select-none font-black">+</span>'), 'Explicit "+" indicator rendered for collapsed state');
assert(settingsContent.includes('span className="text-lg leading-none select-none font-black">-</span>'), 'Explicit "-" indicator rendered for expanded state');
assert(settingsContent.includes('Expand All'), 'Global "Expand All" control button present');
assert(settingsContent.includes('Collapse All'), 'Global "Collapse All" control button present');
assert(settingsContent.includes('AnimatePresence'), 'Smooth accordion animation powered by AnimatePresence');
assert(settingsContent.includes('disabled={allSectionsExpanded}'), 'Expand All is disabled only when every section is already open');
assert(settingsContent.includes('disabled={allSectionsCollapsed}'), 'Collapse All is disabled only when every section is already closed');
assert(settingsContent.includes('flex flex-col gap-2 w-full min-w-0'), 'Plan actions stack vertically so they are not clipped in the settings drawer');
assert(settingsContent.includes('Manage & Upgrade on Stripe'), 'Manage & Upgrade action copy is present in full');
assert(!/flex flex-col sm:flex-row gap-2[\s\S]{0,400}Upgrade to Annual/.test(settingsContent), 'Annual / Stripe plan buttons are not forced into a side-by-side row that overflows the drawer');

// 3. Audit Interactive Toggle Switches
console.log('\n--- 3. Auditing Interactive Toggle Switches ---');
assert(settingsContent.includes('function ToggleSwitch'), 'Reusable ToggleSwitch component declared');
assert(settingsContent.includes('role="switch"'), 'ToggleSwitch uses accessible role="switch"');
assert(settingsContent.includes("checked ? 'ON' : 'OFF'"), 'ToggleSwitch renders explicit ON and OFF text indicators');

const requiredToggles = [
    { id: 'toggle-whisper', name: 'Whisper Mode Toggle' },
    { id: 'toggle-soundscape', name: 'Ambient Soundscapes Toggle' },
    { id: 'toggle-friction', name: 'Realistic Emotional Friction & Disagreements Toggle' },
    { id: 'toggle-haptics', name: 'Smart Toy & Phone Haptics Toggle' },
    { id: 'toggle-vision-memory', name: 'Live Vision Auto-Memory Toggle' },
];

requiredToggles.forEach(toggle => {
    assert(settingsContent.includes(`id="${toggle.id}"`), `Toggle switch configured: ${toggle.name} (${toggle.id})`);
});

// 4. Audit useSettingsStore State & Handlers
console.log('\n--- 4. Auditing useSettingsStore State & Persistence ---');
const storePath = path.join(__dirname, '../apps/web/src/hooks/useSettingsStore.ts');
assert(fs.existsSync(storePath), 'useSettingsStore.ts exists');

const storeContent = fs.readFileSync(storePath, 'utf8');
assert(storeContent.includes('isSoundscapeEnabled: boolean'), 'Store defines isSoundscapeEnabled');
assert(storeContent.includes('soundscapeId: string'), 'Store defines soundscapeId');
assert(storeContent.includes('isAutoVisionMemoryEnabled: boolean'), 'Store defines isAutoVisionMemoryEnabled');
assert(storeContent.includes('isRealisticFrictionEnabled: boolean'), 'Store defines isRealisticFrictionEnabled');
assert(storeContent.includes('setSoundscapeEnabled:'), 'Store defines setSoundscapeEnabled setter');
assert(storeContent.includes('setSoundscapeId:'), 'Store defines setSoundscapeId setter');
assert(storeContent.includes('setAutoVisionMemoryEnabled:'), 'Store defines setAutoVisionMemoryEnabled setter');
assert(storeContent.includes('setRealisticFrictionEnabled:'), 'Store defines setRealisticFrictionEnabled setter');

// 5. Audit persistence.ts
console.log('\n--- 5. Auditing Persistence Schema ---');
const persistencePath = path.join(__dirname, '../apps/web/src/actions/persistence.ts');
const persistenceContent = fs.readFileSync(persistencePath, 'utf8');
assert(persistenceContent.includes('soundscape_enabled?: boolean'), 'persistence.ts accepts soundscape_enabled');
assert(persistenceContent.includes('soundscape_id?: string'), 'persistence.ts accepts soundscape_id');
assert(persistenceContent.includes('auto_vision_memory?: boolean'), 'persistence.ts accepts auto_vision_memory');
assert(persistenceContent.includes('realistic_friction?: boolean'), 'persistence.ts accepts realistic_friction');

// 6. Audit Dead Code Cleanup (CallScreen in Chat)
console.log('\n--- 6. Auditing Code Cleanup in Chat Page ---');
const chatPagePath = path.join(__dirname, '../apps/web/src/app/app/chat/page.tsx');
const chatPageContent = fs.readFileSync(chatPagePath, 'utf8');
assert(!chatPageContent.includes("import { CallScreen }"), 'Dead CallScreen import removed from chat/page.tsx');
assert(!chatPageContent.includes("isCallScreenOpen"), 'Dead isCallScreenOpen state removed from chat/page.tsx');
assert(!chatPageContent.includes("<CallScreen"), 'Dead <CallScreen /> JSX element removed from chat/page.tsx');

// 7. Audit Tech Stack Confidentiality (Project Rule 3)
console.log('\n--- 7. Auditing Tech Stack Confidentiality (Project Rule 3) ---');
const forbiddenKeywords = ['postgres', 'postgresql', 'neon', 'redis', 'sqlite', 'docker', 'aws', 'supabase'];
let leakageFound = false;

forbiddenKeywords.forEach(kw => {
    if (settingsContent.toLowerCase().includes(kw)) {
        console.error(`  ⚠️ LEAK DETECTED in SettingsView.tsx: keyword "${kw}" found!`);
        leakageFound = true;
    }
});

assert(!leakageFound, 'Zero internal tech stack leakages found in user-facing Settings UI text and metadata');

console.log('\n================================================================');
console.log(`📊 AUDIT SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
console.log('================================================================');

if (failedTests > 0) {
    process.exit(1);
} else {
    process.exit(0);
}
