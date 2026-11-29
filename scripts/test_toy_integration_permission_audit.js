const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('🔍 Auditing Toy Integration Permission Enforcement (Zanmi+ & Admin Only)...\n');

// 1. Audit useHardwareStore.ts
const storePath = path.join(__dirname, '../apps/web/src/hooks/useHardwareStore.ts');
const storeContent = fs.readFileSync(storePath, 'utf8');

console.log('1. Checking useHardwareStore.ts:');
assert(storeContent.includes('function isToyIntegrationAllowed()'), 'Must contain isToyIntegrationAllowed check');
assert(storeContent.includes("planId !== 'signal'") && storeContent.includes("'soulmate'"), 'Must verify Zanmi+ subscription tier');
assert(storeContent.includes('isAdmin'), 'Must verify Admin status');
assert(storeContent.includes('if (!isToyIntegrationAllowed())') || storeContent.includes('if (!isHapticEnabled || !isToyIntegrationAllowed())'), 'Must guard pulses and commands');
console.log('  ✓ Client store guards scan, connect, pulse, and pattern executions to Zanmi+ & Admins only');

// 2. Audit PhysicalBridgeModal.tsx
const modalPath = path.join(__dirname, '../apps/web/src/components/abundance/PhysicalBridgeModal.tsx');
const modalContent = fs.readFileSync(modalPath, 'utf8');

console.log('\n2. Checking PhysicalBridgeModal.tsx:');
assert(modalContent.includes('const isZanmiPlus ='), 'Must determine isZanmiPlus');
assert(modalContent.includes('const hasHapticSync = isAdmin || isZanmiPlus'), 'hasHapticSync must require Admin or Zanmi+');
assert(modalContent.includes('if (!hasHapticSync) return;'), 'Must guard handleScan and handleConnect');
assert(modalContent.includes('Toy integration is enabled exclusively for Zanmi+ subscribers'), 'Gate copy must state Zanmi+ exclusivity');
assert(!modalContent.includes('Toy integration is enabled exclusively for Zanmi+ subscribers and Admins'), 'Gate copy must never mention admin access to users');
console.log('  ✓ PhysicalBridgeModal enforces gate, guards scanning/pairing, and states exclusivity to Zanmi+ subscribers (without mentioning admins)');

// 3. Audit actions/abundance.ts
const abundancePath = path.join(__dirname, '../apps/web/src/actions/abundance.ts');
const abundanceContent = fs.readFileSync(abundancePath, 'utf8');

console.log('\n3. Checking actions/abundance.ts:');
assert(abundanceContent.includes("id: 'haptic_sync'") && abundanceContent.includes("tiers: ['soulmate']"), 'tier_features must restrict haptic_sync to soulmate');
assert(abundanceContent.includes("haptic_sync: ['soulmate'].includes(activePlan)"), 'fallback gates must restrict haptic_sync to soulmate');
assert(abundanceContent.includes('is_admin: Boolean(data.is_admin || isAdminEmail(user.email))'), 'getUserAbundance must verify admin status');
console.log('  ✓ Backend abundance layer restricts haptic_sync feature gate to Zanmi+ and confirms admin privilege');

// 4. Audit actions/chat.ts
const chatPath = path.join(__dirname, '../apps/web/src/actions/chat.ts');
const chatContent = fs.readFileSync(chatPath, 'utf8');

console.log('\n4. Checking actions/chat.ts:');
assert(chatContent.includes('is_intimate_tool_connected: Boolean(context.is_intimate_tool_connected && (isZanmiPlusForRouting || isAdminForRouting))'), 'is_intimate_tool_connected must require Zanmi+ or Admin');
assert(chatContent.includes('can_suggest_intimate_tool: Boolean(context.can_suggest_intimate_tool && (isZanmiPlusForRouting || isAdminForRouting))'), 'can_suggest_intimate_tool must require Zanmi+ or Admin');
assert(chatContent.includes('is_haptic_enabled: Boolean((context.is_haptic_enabled || false) && (isZanmiPlusForRouting || isAdminForRouting))'), 'is_haptic_enabled must require Zanmi+ or Admin');
console.log('  ✓ Chat AI prompt context restricts intimate device commands and suggestions strictly to Zanmi+ and Admins');

// 5. Audit UserGuideModal.tsx
const guidePath = path.join(__dirname, '../apps/web/src/components/chat/UserGuideModal.tsx');
const guideContent = fs.readFileSync(guidePath, 'utf8');

console.log('\n5. Checking UserGuideModal.tsx:');
assert(guideContent.includes('Exclusively available to Zanmi+ subscribers'), 'User guide must note Zanmi+ requirement');
assert(!guideContent.includes('Exclusively available to Zanmi+ subscribers and Admins'), 'User guide must never mention admin access to users');
console.log('  ✓ User guide copy states exclusivity to Zanmi+ subscribers (without mentioning admins)');

console.log('\n🎉 ALL PERMISSION AUDITS PASSED: Toy integration is strictly restricted to Zanmi+ subscribers!');
